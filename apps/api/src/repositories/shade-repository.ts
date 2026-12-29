import type { classifyColor } from "@color-bank-hub/contracts/color-classification";
import { searchWords } from "@color-bank-hub/contracts/common";
import type { ShadeInput, ShadeQuery } from "@color-bank-hub/contracts/shade";
import { brands, productFormatItems, products, shadeBenchmarks, shades } from "@color-bank-hub/db";
import { and, asc, count, desc, eq, getTableColumns, ilike, inArray, isNotNull, ne, or, type SQL, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { db, type Executor } from "#api/lib/db.js";

type Lch = { lchL: number; lchC: number; lchH: number };

// Composition is confidential: only findShade reads it, and the service decides who sees it.
const { composition, ...publicColumns } = getTableColumns(shades);

function selectShades() {
  return db
    .select({
      shade: publicColumns,
      product: getTableColumns(products),
      brand: getTableColumns(brands),
      formatItem: getTableColumns(productFormatItems),
    })
    .from(shades)
    .innerJoin(products, eq(products.id, shades.productId))
    .innerJoin(brands, eq(brands.id, products.brandId))
    .innerJoin(productFormatItems, eq(productFormatItems.id, products.productFormatItemId));
}

type ShadeRow = Awaited<ReturnType<typeof selectShades>>[number];
const toShade = ({ shade, product, brand, formatItem }: ShadeRow) => ({ ...shade, product, brand, formatItem });

const sortColumns = {
  brand: brands.name,
  product: products.name,
  format: productFormatItems.name,
  name: shades.name,
  sku: shades.sku,
  undertone: shades.undertone,
  season: shades.season,
  hueMunsell: shades.hueMunsell,
  colorFamily: shades.colorFamily,
  valueClass: shades.valueClass,
  chromaClass: shades.chromaClass,
  createdAt: shades.createdAt,
  hue: shades.hslH,
  lightness: shades.hslL,
  lchL: shades.lchL,
  lchC: shades.lchC,
  lchH: shades.lchH,
  labA: shades.labA,
  labB: shades.labB,
};

function shadeFilters(query: ShadeQuery) {
  const anyOf = (column: AnyPgColumn, values?: string[]) => (values?.length ? inArray(column, values) : undefined);
  return [
    query.brandId ? eq(brands.id, query.brandId) : undefined,
    query.productId ? eq(products.id, query.productId) : undefined,
    query.productFormatId ? eq(productFormatItems.productFormatId, query.productFormatId) : undefined,
    query.productFormatItemId ? eq(products.productFormatItemId, query.productFormatItemId) : undefined,
    query.productFormatItemIds ? inArray(products.productFormatItemId, query.productFormatItemIds) : undefined,
    anyOf(brands.name, query.brandNames),
    anyOf(products.name, query.productNames),
    anyOf(productFormatItems.name, query.formatNames),
    anyOf(shades.undertone, query.undertones),
    anyOf(shades.season, query.seasons),
    anyOf(shades.hueMunsell, query.hueMunsells),
    anyOf(shades.colorFamily, query.colorFamilies),
    anyOf(shades.valueClass, query.valueClasses),
    anyOf(shades.chromaClass, query.chromaClasses),
    query.origin ? eq(brands.isOwn, query.origin === "own") : undefined,
    query.search ? searchFilter(query.search) : undefined,
  ];
}

/** Every word may be in another column: "2aN Rosy" is a brand and a shade. */
function searchFilter(search: string) {
  return and(
    ...searchWords(search).map((word) => {
      const pattern = `%${word.replace(/[\\%_]/g, "\\$&")}%`;
      return or(ilike(shades.name, pattern), ilike(shades.sku, pattern), ilike(products.name, pattern), ilike(brands.name, pattern));
    }),
  );
}

export async function listShades(query: ShadeQuery) {
  const where = and(...shadeFilters(query));
  const order = query.direction === "asc" ? asc : desc;
  const formatOrder = query.sort === "format" ? [] : [asc(productFormatItems.sortOrder)];
  const [rows, [total]] = await Promise.all([
    selectShades()
      .where(where)
      .orderBy(...formatOrder, order(sortColumns[query.sort]), asc(shades.id))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize),
    db
      .select({ count: count() })
      .from(shades)
      .innerJoin(products, eq(products.id, shades.productId))
      .innerJoin(brands, eq(brands.id, products.brandId))
      .innerJoin(productFormatItems, eq(productFormatItems.id, products.productFormatItemId))
      .where(where),
  ]);
  const benchmarksOf = await listBenchmarks(rows.map(({ shade }) => shade.id));
  return {
    items: rows.map((row) => ({ ...toShade(row), ...benchmarksOf(row.shade.id) })),
    pagination: { page: query.page, pageSize: query.pageSize, total: total.count },
  };
}

/** The score of colorDistance() in contracts/color.ts, as SQL: lower is more similar. Null for a shade without LCh values. */
function similarity(target: Lch) {
  const hueGap = sql`least(abs(${shades.lchH} - ${target.lchH}), 360 - abs(${shades.lchH} - ${target.lchH}))`;
  const lightnessGap = sql`abs(${shades.lchL} - ${target.lchL})`;
  const isGrayish = target.lchC < 10;
  return isGrayish ? lightnessGap : sql`${hueGap} / 15 + ${lightnessGap} / 8`;
}

async function listNearest(target: Lch, limit: number, ...filters: (SQL | undefined)[]) {
  const distance = similarity(target);
  const rows = await selectShades()
    .where(and(...filters, sql`${distance} is not null`))
    .orderBy(asc(distance), asc(shades.id))
    .limit(limit);
  return rows.map(toShade);
}

export function findNearestShades(target: Lch, filters: { isOwn: boolean; productFormatItemId: number | undefined }) {
  return listNearest(
    target,
    5,
    eq(brands.isOwn, filters.isOwn),
    filters.productFormatItemId ? eq(products.productFormatItemId, filters.productFormatItemId) : undefined,
  );
}

export function findSimilarShades(target: Lch & { productId: string; codes: string[] }) {
  return listNearest(target, 8, inArray(productFormatItems.code, target.codes), ne(shades.productId, target.productId));
}

async function distinctValues<T extends AnyPgColumn>(column: T) {
  const rows = await db
    .selectDistinct({ value: column })
    .from(shades)
    .innerJoin(products, eq(products.id, shades.productId))
    .innerJoin(brands, eq(brands.id, products.brandId))
    .innerJoin(productFormatItems, eq(productFormatItems.id, products.productFormatItemId))
    .where(isNotNull(column))
    .orderBy(asc(column));
  return rows.map((row) => row.value as T["_"]["data"]);
}

export async function listShadeFilterOptions() {
  const [brandNames, productNames, formatNames, undertones, seasons, hueMunsells, colorFamilies, valueClasses, chromaClasses] = await Promise.all([
    distinctValues(brands.name),
    distinctValues(products.name),
    distinctValues(productFormatItems.name),
    distinctValues(shades.undertone),
    distinctValues(shades.season),
    distinctValues(shades.hueMunsell),
    distinctValues(shades.colorFamily),
    distinctValues(shades.valueClass),
    distinctValues(shades.chromaClass),
  ]);
  return { brandNames, productNames, formatNames, undertones, seasons, hueMunsells, colorFamilies, valueClasses, chromaClasses };
}

export async function listShadesByIds(ids: string[]) {
  const rows = await selectShades().where(inArray(shades.id, ids));
  return rows.map(toShade);
}

export async function findShade(id: string) {
  const [[row], [formula], benchmarksOf] = await Promise.all([
    selectShades().where(eq(shades.id, id)),
    db.select({ composition }).from(shades).where(eq(shades.id, id)),
    listBenchmarks([id]),
  ]);
  return row && { ...toShade(row), ...formula, ...benchmarksOf(id) };
}

/** Returns a lookup: the benchmarks of one of these shades, in both directions. */
async function listBenchmarks(ids: string[]) {
  const [to, from] = await Promise.all([
    linkedShades(shadeBenchmarks.shadeId, shadeBenchmarks.benchmarkShadeId, ids),
    linkedShades(shadeBenchmarks.benchmarkShadeId, shadeBenchmarks.shadeId, ids),
  ]);
  return (id: string) => ({
    benchmarkedTo: to.filter((link) => link.ownId === id).map((link) => link.shade),
    benchmarkFor: from.filter((link) => link.ownId === id).map((link) => link.shade),
  });
}

function linkedShades(own: AnyPgColumn, other: AnyPgColumn, ids: string[]) {
  return db
    .select({ ownId: own, shade: { id: shades.id, name: shades.name, product: products.name, brand: brands.name } })
    .from(shadeBenchmarks)
    .innerJoin(shades, eq(shades.id, other))
    .innerJoin(products, eq(products.id, shades.productId))
    .innerJoin(brands, eq(brands.id, products.brandId))
    .where(inArray(own, ids))
    .orderBy(asc(brands.name), asc(shades.name));
}

export async function updateShade(tx: Executor, id: string, values: Partial<typeof shades.$inferInsert>) {
  await tx.update(shades).set(values).where(eq(shades.id, id));
}

export async function replaceBenchmarks(tx: Executor, shadeId: string, benchmarkShadeIds: string[]) {
  await tx.delete(shadeBenchmarks).where(eq(shadeBenchmarks.shadeId, shadeId));
  await createBenchmarks(
    tx,
    benchmarkShadeIds.map((benchmarkShadeId) => ({ shadeId, benchmarkShadeId })),
  );
}

export async function countInFormatItem(ids: string[], productFormatItemId: number) {
  const [row] = await db
    .select({ count: count() })
    .from(shades)
    .innerJoin(products, eq(products.id, shades.productId))
    .where(and(inArray(shades.id, ids), eq(products.productFormatItemId, productFormatItemId)));
  return row.count;
}

export type ShadeLabels = Pick<
  typeof shades.$inferInsert,
  "undertone" | "season" | "hueMunsell" | "colorFamily" | "colorSub" | "valueClass" | "chromaClass"
>;

export function listCategoryHexes(tx: Executor, productFormatId: number) {
  return tx
    .select({ id: shades.id, hex: shades.hex })
    .from(shades)
    .innerJoin(products, eq(products.id, shades.productId))
    .innerJoin(productFormatItems, eq(productFormatItems.id, products.productFormatItemId))
    .where(eq(productFormatItems.productFormatId, productFormatId));
}

export function updateLabels(tx: Executor, id: string, labels: ShadeLabels) {
  return tx.update(shades).set(labels).where(eq(shades.id, id));
}

export async function findShadesForImport(input: { productIds: string[]; names: string[]; skus: string[] }) {
  const names = input.names.map((value) => value.toLowerCase());
  const sameName = input.productIds.length ? and(inArray(shades.productId, input.productIds), inArray(sql`lower(${shades.name})`, names)) : undefined;
  const sameSku = input.skus.length ? inArray(shades.sku, input.skus) : undefined;
  const where = or(sameName, sameSku);
  if (!where) return [];
  return db.select({ id: shades.id, productId: shades.productId, name: shades.name, sku: shades.sku }).from(shades).where(where);
}

export async function findBenchmarkCandidates(names: string[]) {
  if (!names.length) return [];
  return db
    .select({ id: shades.id, name: shades.name, product: products.name, brand: brands.name, isOwn: brands.isOwn, code: productFormatItems.code })
    .from(shades)
    .innerJoin(products, eq(products.id, shades.productId))
    .innerJoin(brands, eq(brands.id, products.brandId))
    .innerJoin(productFormatItems, eq(productFormatItems.id, products.productFormatItemId))
    .where(
      inArray(
        sql`lower(${shades.name})`,
        names.map((value) => value.toLowerCase()),
      ),
    );
}

export async function createClassifiedShade(tx: Executor, values: ShadeInput & ReturnType<typeof classifyColor> & { createdBy: string }) {
  const [row] = await tx
    .insert(shades)
    .values(values as typeof shades.$inferInsert)
    .returning({ id: shades.id });
  return row.id;
}

export async function createBenchmarks(tx: Executor, links: { shadeId: string; benchmarkShadeId: string }[]) {
  if (links.length) await tx.insert(shadeBenchmarks).values(links);
}
