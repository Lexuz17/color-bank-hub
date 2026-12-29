import { colorDistance, colorMetrics } from "@color-bank-hub/contracts/color";
import { classifyColor, munsellHues } from "@color-bank-hub/contracts/color-classification";
import type { CompositionItem } from "@color-bank-hub/contracts/common";
import type {
  FormulationInput,
  NearestPrototype,
  NearestPrototypeQuery,
  PrototypeDetail,
  PrototypeInput,
  PrototypeList,
  PrototypeQuery,
  PrototypeRequest,
  PrototypeStatus,
  PrototypeStatusChange,
  TargetLabels,
  TargetMap,
  TransitionInput,
} from "@color-bank-hub/contracts/prototype";
import { can } from "@color-bank-hub/contracts/rbac";
import { fail } from "#api/core/errors.js";
import { db, type Executor } from "#api/lib/db.js";
import { presignDownload } from "#api/lib/storage.js";
import type { AuthUser } from "#api/middleware/auth.js";
import * as repository from "#api/repositories/prototype-request-repository.js";
import { findActiveOrNull } from "#api/services/classification-config-service.js";
import { countShadesInFormatItem, listShadesByIds } from "#api/services/shade-service.js";
import { verifyUpload } from "#api/services/upload-service.js";

const nextStatuses: Record<PrototypeStatus, PrototypeStatus[]> = {
  pending: ["approved", "declined"],
  approved: ["formulating"],
  formulating: [],
  completed: [],
  declined: [],
};

/** Field-level RBAC, as for shades: left out for roles that may not see formulas, also on their own request. */
function visibleComposition(composition: unknown, user: AuthUser) {
  return can(user.role, "shade:viewComposition") ? (composition as CompositionItem[] | null) : undefined;
}

type SummaryRow = Awaited<ReturnType<typeof repository.listRequests>>["items"][number];

/** A stored request as the web shows it, in the list and on its page. */
function summaryOf({ formatItem, shade, ...request }: SummaryRow, statusChanges: PrototypeStatusChange[], user: AuthUser): PrototypeRequest {
  return {
    ...request,
    formatItemName: formatItem.name,
    targetLabels: request.targetLabels as TargetLabels | null,
    composition: visibleComposition(request.composition, user),
    createdAt: request.createdAt.toISOString(),
    statusChanges,
    benchmark: shade && {
      id: shade.id,
      name: shade.name,
      hex: shade.hex,
      product: shade.product.name,
      brand: shade.product.brand.name,
      formatItemName: shade.product.formatItem.name,
    },
  };
}

export async function listRequests(query: PrototypeQuery, user: AuthUser): Promise<PrototypeList> {
  const seesAll = can(user.role, "prototype:process") && query.scope === "all";
  const requesterId = seesAll ? (query.requesterId ?? null) : user.id;
  const [{ items, total }, counts, formatCounts, requesters] = await Promise.all([
    repository.listRequests(query, requesterId),
    repository.countRequestsByStatus(query, requesterId),
    repository.countRequestsByFormat(query, requesterId),
    seesAll ? repository.listRequesters() : [],
  ]);
  const statusChanges = await statusChangesOf(items.map((item) => item.id));
  return {
    items: items.map((item) => summaryOf(item, statusChanges.get(item.id) ?? [], user)),
    pagination: { page: query.page, pageSize: query.pageSize, total },
    // Without prototype:process the scope is always mine, so the numbers count only their own requests.
    counts,
    formatCounts,
    requesters,
  };
}

export async function findNearestPrototypes({ hex, productFormatItemId, stage }: NearestPrototypeQuery, user: AuthUser): Promise<NearestPrototype[]> {
  const requesterId = can(user.role, "prototype:process") ? null : user.id;
  const statuses: PrototypeStatus[] = stage === "all" ? ["pending", "approved", "formulating", "completed"] : ["completed"];
  const prototypes = await repository.listTargetColors(statuses, requesterId, productFormatItemId);
  const target = colorMetrics(hex);
  return prototypes
    .flatMap(({ targetHex, ...prototype }) =>
      targetHex ? [{ prototype: { ...prototype, targetHex }, distance: colorDistance(target, colorMetrics(targetHex)) }] : [],
    )
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 5)
    .map(({ prototype }) => prototype);
}

export async function findRequest(id: string, user: AuthUser): Promise<PrototypeDetail> {
  const row = await repository.findRequest(id);
  // Someone else's request reads as missing, so its existence is not revealed.
  if (!row || (row.requesterId !== user.id && !can(user.role, "prototype:process")))
    fail("NOT_FOUND", "Prototype request not found", "REQUEST_NOT_FOUND");
  // requesterId and the stored keys stay on the server.
  const { requesterId: _requesterId, targetMap, resultPhotoKeys, ...request } = row;
  const map = targetMap as TargetMap | null;
  const [mapShades, [benchmark], resultPhotos, statusChanges] = await Promise.all([
    map ? listShadesByIds(map.shadeIds) : [],
    row.shade ? listShadesByIds([row.shade.id]) : [],
    Promise.all(resultPhotoKeys.map(async (key) => ({ key, url: await presignDownload(key) }))),
    statusChangesOf([id]),
  ]);
  return {
    ...summaryOf(request, statusChanges.get(id) ?? [], user),
    targetMap: map ? { name: map.name, viewMode: map.viewMode, axisX: map.axisX ?? null, axisY: map.axisY ?? null, shades: mapShades } : null,
    benchmarkPhotoUrls: [benchmark?.lipPhotoUrl, benchmark?.swatchPhotoUrl].filter((url) => typeof url === "string"),
    resultPhotos,
  };
}

/** Status changes per request id. */
async function statusChangesOf(requestIds: string[]) {
  const changes = new Map<string, PrototypeStatusChange[]>();
  for (const row of await repository.listStatusChanges(requestIds)) {
    const change = {
      status: row.status,
      actor: row.actorName ? { name: row.actorName, role: row.actorRole } : null,
      createdAt: row.createdAt.toISOString(),
    };
    changes.set(row.requestId, [...(changes.get(row.requestId) ?? []), change]);
  }
  return changes;
}

export async function createRequest(input: PrototypeInput, user: AuthUser) {
  const shadeIds = [...new Set(input.targetMap.shadeIds)];
  if ((await countShadesInFormatItem(shadeIds, input.productFormatItemId)) !== shadeIds.length)
    fail("BUSINESS_RULE", "Every shade of the map must exist and belong to the request's format", "TARGET_MAP_FORMAT_MISMATCH");

  let targetHex = input.targetHex;
  let benchmarkId: string | null = null;
  if (input.type === "benchmark_matching") {
    if (!input.benchmarkShadeId) fail("BUSINESS_RULE", "Choose the benchmark shade to match", "BENCHMARK_REQUIRED");
    const [benchmark] = await listShadesByIds([input.benchmarkShadeId]);
    if (!benchmark) fail("BUSINESS_RULE", "Benchmark shade not found", "BENCHMARK_NOT_FOUND");
    if (benchmark.brand.isOwn) fail("BUSINESS_RULE", "The benchmark must be a shade of an external brand", "BENCHMARK_NOT_EXTERNAL");
    // The target is the benchmark's color.
    targetHex = benchmark.hex;
    benchmarkId = benchmark.id;
  }

  // Without an active config the request is still accepted, without labels.
  const config = await findActiveOrNull(input.productFormatItemId);
  const labels = config ? classifyColor(targetHex, config) : null;
  const { id } = await repository.createRequest({
    requesterId: user.id,
    type: input.type,
    priority: input.priority,
    description: input.description,
    brandNameNew: input.brandNameNew,
    productNameNew: input.productNameNew,
    targetHex,
    productFormatItemId: input.productFormatItemId,
    shadeId: benchmarkId,
    targetLabels: labels && {
      undertone: labels.undertone,
      season: labels.season,
      hueMunsell: labels.hueMunsell,
      colorFamily: labels.colorFamily,
      valueClass: labels.valueClass,
      chromaClass: labels.chromaClass,
    },
    targetMap: { ...input.targetMap, shadeIds },
  });
  return findRequest(id, user);
}

export async function transition(id: string, input: TransitionInput, user: AuthUser) {
  await db.transaction(async (tx) => {
    const current = await repository.findForUpdate(tx, id);
    if (!current) fail("NOT_FOUND", "Prototype request not found", "REQUEST_NOT_FOUND");
    if (!nextStatuses[current.status].includes(input.status))
      fail("CONFLICT", `Cannot move from ${current.status} to ${input.status}`, "INVALID_TRANSITION");
    // The permission depends on the target status, so the route cannot check it.
    if ((input.status === "approved" || input.status === "declined") && !can(user.role, "prototype:decide"))
      fail("FORBIDDEN", "Only an admin can approve or decline a request", "DECIDE_NOT_ALLOWED");
    if (input.status === "declined" && !input.declineReason) fail("BUSINESS_RULE", "A decline reason is required", "DECLINE_REASON_REQUIRED");

    let naming = {};
    if (input.status === "approved") {
      // e.g. Yellow-Red_TG001
      const { code, next } = await repository.nextSequence(tx, current.productFormatItemId);
      const hue = (current.targetLabels as TargetLabels | null)?.hueMunsell;
      naming = { sequenceNo: next, autoName: `${hue ? (munsellHues[hue] ?? hue) : "Unclassified"}_${code}${String(next).padStart(3, "0")}` };
    }
    const decided = input.status === "approved" || input.status === "declined";
    await repository.updateRequest(tx, id, {
      ...naming,
      status: input.status,
      ...(decided ? { decidedBy: user.id, decidedAt: new Date() } : {}),
      declineReason: input.status === "declined" ? input.declineReason : null,
    });
    await repository.insertStatusAudit(tx, user.id, id, current.status, input.status);
  });
  return findRequest(id, user);
}

/** Save draft: stores the formulation, the request stays formulating. */
export async function updateFormulation(id: string, input: FormulationInput, user: AuthUser) {
  await db.transaction(async (tx) => {
    await saveFormulation(tx, id, input);
  });
  return findRequest(id, user);
}

/** Done Formulating: stores the formulation and finishes the request in one transaction, so a refused finish saves nothing. */
export async function completeFormulation(id: string, input: FormulationInput, user: AuthUser) {
  await db.transaction(async (tx) => {
    const photoKeys = await saveFormulation(tx, id, input);
    if (photoKeys.length === 0) fail("BUSINESS_RULE", "Upload at least one result photo before finishing", "RESULT_REQUIRED");
    await repository.updateRequest(tx, id, { status: "completed" });
    await repository.insertStatusAudit(tx, user.id, id, "formulating", "completed");
  });
  return findRequest(id, user);
}

/** Stores the formulation of a request that is formulating. Returns its result photo keys after the save. */
async function saveFormulation(tx: Executor, id: string, input: FormulationInput) {
  const current = await repository.findForUpdate(tx, id);
  if (!current) fail("NOT_FOUND", "Prototype request not found", "REQUEST_NOT_FOUND");
  if (current.status !== "formulating") fail("CONFLICT", "Formulation can only be edited while formulating", "NOT_FORMULATING");
  for (const key of input.resultPhotoKeys ?? []) {
    if (!current.resultPhotoKeys.includes(key)) await verifyUpload(key, "prototype-result");
  }
  await repository.updateRequest(tx, id, input);
  return input.resultPhotoKeys ?? current.resultPhotoKeys;
}
