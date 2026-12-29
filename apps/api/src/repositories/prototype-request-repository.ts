import { searchWords } from "@color-bank-hub/contracts/common";
import type { PrototypeQuery, PrototypeStatus } from "@color-bank-hub/contracts/prototype";
import { auditLogs, brands, productFormatItems, products, prototypeRequests, shades, users } from "@color-bank-hub/db";
import { and, asc, count, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { db, type Executor } from "#api/lib/db.js";

function sharedFilters(query: PrototypeQuery, requesterId: string | null) {
  return [
    requesterId ? eq(prototypeRequests.requesterId, requesterId) : undefined,
    query.type ? eq(prototypeRequests.type, query.type) : undefined,
    query.priority ? eq(prototypeRequests.priority, query.priority) : undefined,
    query.search ? searchFilter(query.search) : undefined,
    // The day in the users' time zone: created_at is an instant and the database runs in UTC.
    query.requestedFrom ? sql`(${prototypeRequests.createdAt} at time zone 'Asia/Jakarta')::date >= ${query.requestedFrom}` : undefined,
    query.requestedTo ? sql`(${prototypeRequests.createdAt} at time zone 'Asia/Jakarta')::date <= ${query.requestedTo}` : undefined,
  ];
}

function searchFilter(search: string) {
  return and(
    ...searchWords(search).map((word) => {
      const pattern = `%${word.replace(/[\\%_]/g, "\\$&")}%`;
      const matchingShades = db
        .select({ id: shades.id })
        .from(shades)
        .innerJoin(products, eq(products.id, shades.productId))
        .innerJoin(brands, eq(brands.id, products.brandId))
        .where(or(ilike(shades.name, pattern), ilike(products.name, pattern), ilike(brands.name, pattern)));
      return or(
        ilike(prototypeRequests.autoName, pattern),
        ilike(prototypeRequests.brandNameNew, pattern),
        ilike(prototypeRequests.productNameNew, pattern),
        inArray(prototypeRequests.shadeId, matchingShades),
      );
    }),
  );
}

function statusFilter(status: PrototypeQuery["status"]) {
  if (status === "closed") return inArray(prototypeRequests.status, ["completed", "declined"]);
  return status ? eq(prototypeRequests.status, status) : undefined;
}

function formatFilter(productFormatItemId: number | undefined) {
  return productFormatItemId ? eq(prototypeRequests.productFormatItemId, productFormatItemId) : undefined;
}

const summaryColumns = {
  id: true,
  type: true,
  priority: true,
  description: true,
  brandNameNew: true,
  productNameNew: true,
  targetHex: true,
  productFormatItemId: true,
  targetLabels: true,
  autoName: true,
  status: true,
  declineReason: true,
  baseType: true,
  ingredientsInci: true,
  composition: true,
  resultNotes: true,
  createdAt: true,
} as const;

const summaryRelations = {
  formatItem: { columns: { name: true } },
  requester: { columns: { id: true, name: true, role: true } },
  /** The benchmark, null when the request has none. */
  shade: {
    columns: { id: true, name: true, hex: true },
    with: {
      product: {
        columns: { name: true },
        with: {
          brand: { columns: { name: true } },
          formatItem: { columns: { name: true } },
        },
      },
    },
  },
} as const;

export async function listRequests(query: PrototypeQuery, requesterId: string | null) {
  const where = and(...sharedFilters(query, requesterId), statusFilter(query.status), formatFilter(query.productFormatItemId));
  const [items, [total]] = await Promise.all([
    db.query.prototypeRequests.findMany({
      columns: summaryColumns,
      with: summaryRelations,
      where,
      orderBy: [desc(prototypeRequests.createdAt), asc(prototypeRequests.id)],
      limit: query.pageSize,
      offset: (query.page - 1) * query.pageSize,
    }),
    db.select({ count: count() }).from(prototypeRequests).where(where),
  ]);
  return { items, total: total.count };
}

export async function listTargetColors(statuses: PrototypeStatus[], requesterId: string | null, productFormatItemId: number | undefined) {
  return db
    .select({
      id: prototypeRequests.id,
      autoName: prototypeRequests.autoName,
      brandNameNew: prototypeRequests.brandNameNew,
      productNameNew: prototypeRequests.productNameNew,
      formatItemName: productFormatItems.name,
      targetHex: prototypeRequests.targetHex,
      status: prototypeRequests.status,
    })
    .from(prototypeRequests)
    .innerJoin(productFormatItems, eq(productFormatItems.id, prototypeRequests.productFormatItemId))
    .where(
      and(
        inArray(prototypeRequests.status, statuses),
        requesterId ? eq(prototypeRequests.requesterId, requesterId) : undefined,
        formatFilter(productFormatItemId),
      ),
    );
}

export async function listRequesters() {
  return db
    .selectDistinct({ id: users.id, name: users.name })
    .from(prototypeRequests)
    .innerJoin(users, eq(users.id, prototypeRequests.requesterId))
    .orderBy(asc(users.name));
}

export async function countRequestsByFormat(query: PrototypeQuery, requesterId: string | null) {
  return db
    .select({ productFormatItemId: prototypeRequests.productFormatItemId, count: count() })
    .from(prototypeRequests)
    .where(and(...sharedFilters(query, requesterId), statusFilter(query.status)))
    .groupBy(prototypeRequests.productFormatItemId);
}

export async function countRequestsByStatus(query: PrototypeQuery, requesterId: string | null) {
  const [row] = await db
    .select({
      all: sql<number>`count(*)::int`,
      pending: sql<number>`count(*) filter (where ${prototypeRequests.status} = 'pending')::int`,
      approved: sql<number>`count(*) filter (where ${prototypeRequests.status} = 'approved')::int`,
      formulating: sql<number>`count(*) filter (where ${prototypeRequests.status} = 'formulating')::int`,
      closed: sql<number>`count(*) filter (where ${prototypeRequests.status} in ('completed', 'declined'))::int`,
    })
    .from(prototypeRequests)
    .where(and(...sharedFilters(query, requesterId), formatFilter(query.productFormatItemId)));
  return row;
}

export async function findRequest(id: string) {
  return db.query.prototypeRequests.findFirst({
    columns: { ...summaryColumns, requesterId: true, targetMap: true, resultPhotoKeys: true },
    with: summaryRelations,
    where: eq(prototypeRequests.id, id),
  });
}

export async function listStatusChanges(requestIds: string[]) {
  return db
    .select({
      requestId: auditLogs.targetId,
      status: sql<PrototypeStatus>`${auditLogs.after}->>'status'`,
      // Left join: null when the account was deleted.
      actorName: users.name,
      actorRole: users.role,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorId))
    .where(
      and(eq(auditLogs.targetType, "prototype_request"), eq(auditLogs.action, "prototype.status.changed"), inArray(auditLogs.targetId, requestIds)),
    )
    .orderBy(asc(auditLogs.id));
}

export async function findForUpdate(tx: Executor, id: string) {
  const [row] = await tx
    .select({
      status: prototypeRequests.status,
      productFormatItemId: prototypeRequests.productFormatItemId,
      targetLabels: prototypeRequests.targetLabels,
      resultPhotoKeys: prototypeRequests.resultPhotoKeys,
    })
    .from(prototypeRequests)
    .where(eq(prototypeRequests.id, id))
    .for("update");
  return row;
}

export async function createRequest(values: typeof prototypeRequests.$inferInsert) {
  const [row] = await db.insert(prototypeRequests).values(values).returning({ id: prototypeRequests.id });
  return row;
}

export async function nextSequence(tx: Executor, productFormatItemId: number) {
  await tx.execute(sql`select pg_advisory_xact_lock(1847, ${productFormatItemId})`);
  const [format] = await tx.select({ code: productFormatItems.code }).from(productFormatItems).where(eq(productFormatItems.id, productFormatItemId));
  const [sequence] = await tx
    .select({ next: sql<number>`coalesce(max(${prototypeRequests.sequenceNo}), 0)::int + 1` })
    .from(prototypeRequests)
    .where(eq(prototypeRequests.productFormatItemId, productFormatItemId));
  return { code: format.code, next: sequence.next };
}

export async function updateRequest(tx: Executor, id: string, values: Partial<typeof prototypeRequests.$inferInsert>) {
  await tx.update(prototypeRequests).set(values).where(eq(prototypeRequests.id, id));
}

export async function insertStatusAudit(tx: Executor, actorId: string, id: string, before: string, after: string) {
  await tx.insert(auditLogs).values({
    actorId,
    action: "prototype.status.changed",
    targetType: "prototype_request",
    targetId: id,
    before: { status: before },
    after: { status: after },
  });
}
