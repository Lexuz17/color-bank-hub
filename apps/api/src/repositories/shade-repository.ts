import { and, asc, desc, eq, ilike, inArray, isNotNull, or, count, getTableColumns, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { db } from "#api/lib/db.js";
import { brands, products, productFormatItems, shadeBenchmarks, shades } from "@color-bank-hub/db";
import type { ShadeInput, ShadeQuery } from "@color-bank-hub/contracts/shade";
import { fail } from "#api/core/errors.js";
import { colorMetrics } from "@color-bank-hub/contracts/color";
import type { classifyColor } from "@color-bank-hub/contracts/color-classification";

type Executor = Parameters<Parameters<typeof db.transaction>[0]>[0];
// Composition is returned only on own-brand detail records, never on external products.
const view = {
  shade: getTableColumns(shades),
  product: getTableColumns(products),
  brand: getTableColumns(brands),
  formatItem: getTableColumns(productFormatItems),
};
export async function listShades(query: ShadeQuery) {
  const textFilter = (column: AnyPgColumn, values?: string[]) =>
    values?.length ? or(...values.map((value) => ilike(column, `%${value.replace(/[\\%_]/g, "\\$&")}%`))) : undefined;
  const filters: (SQL | undefined)[] = [
    query.brandId ? eq(brands.id, query.brandId) : undefined,
    query.productId ? eq(products.id, query.productId) : undefined,
    query.productFormatId ? eq(productFormatItems.productFormatId, query.productFormatId) : undefined,
    query.productFormatItemId ? eq(products.productFormatItemId, query.productFormatItemId) : undefined,
    query.productFormatItemIds ? inArray(products.productFormatItemId, query.productFormatItemIds) : undefined,
    query.season ? eq(shades.season, query.season) : undefined,
    query.undertone ? eq(shades.undertone, query.undertone) : undefined,
    query.colorFamily ? eq(shades.colorFamily, query.colorFamily) : undefined,
    query.hueMunsell ? eq(shades.hueMunsell, query.hueMunsell) : undefined,
    textFilter(brands.name, query.brandName),
    textFilter(products.name, query.productName),
    textFilter(productFormatItems.name, query.formatName),
    query.undertones?.length ? inArray(shades.undertone, query.undertones) : undefined,
    query.seasons?.length ? inArray(shades.season, query.seasons) : undefined,
    textFilter(shades.hueMunsell, query.hueMunsells),
    textFilter(shades.colorFamily, query.colorFamilies),
    textFilter(shades.valueClass, query.valueClasses),
    textFilter(shades.chromaClass, query.chromaClasses),
  ];
  if (query.search) {
    const pattern = `%${query.search.replace(/[\\%_]/g, "\\$&")}%`;
    filters.push(or(ilike(shades.name, pattern), ilike(shades.sku, pattern), ilike(products.name, pattern), ilike(brands.name, pattern)));
  }
  const where = and(...filters);
  const sortColumn = {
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
    flag: sql<boolean>`exists (select 1 from ${shadeBenchmarks} where ${shadeBenchmarks.shadeId} = ${shades.id} or ${shadeBenchmarks.benchmarkShadeId} = ${shades.id})`,
    hex: shades.hex,
    createdAt: shades.createdAt,
    hue: shades.hslH,
    lightness: shades.hslL,
    lchL: shades.lchL,
    lchC: shades.lchC,
    lchH: shades.lchH,
    labA: shades.labA,
    labB: shades.labB,
  }[query.sort];
  const order = query.direction === "asc" ? asc : desc;
  const [rows, totals] = await Promise.all([
    db
      .select(view)
      .from(shades)
      .innerJoin(products, eq(products.id, shades.productId))
      .innerJoin(brands, eq(brands.id, products.brandId))
      .innerJoin(productFormatItems, eq(productFormatItems.id, products.productFormatItemId))
      .where(where)
      .orderBy(order(sortColumn), asc(shades.id))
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
  const links = await listBenchmarkLinks(rows.map(({ shade }) => shade.id));
  return {
    items: rows.map(({ shade, product, brand, formatItem }) => {
      const { composition: _composition, ...publicShade } = shade;
      return {
        ...publicShade,
        product,
        brand,
        formatItem,
        benchmarkedTo: links.benchmarkedTo.get(shade.id) ?? [],
        benchmarkFor: links.benchmarkFor.get(shade.id) ?? [],
      };
    }),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total: totals[0].count,
    },
  };
}

export async function findSimilarShades(id: string) {
  const [target] = await db.select({ labL: shades.labL, labA: shades.labA, labB: shades.labB }).from(shades).where(eq(shades.id, id));
  if (!target) fail("NOT_FOUND", "Shade not found");
  if (target.labL === null || target.labA === null || target.labB === null) return [];
  const distance = sql<number>`sqrt(power(${shades.labL} - ${target.labL}, 2) + power(${shades.labA} - ${target.labA}, 2) + power(${shades.labB} - ${target.labB}, 2))`;
  const rows = await db
    .select(view)
    .from(shades)
    .innerJoin(products, eq(products.id, shades.productId))
    .innerJoin(brands, eq(brands.id, products.brandId))
    .innerJoin(productFormatItems, eq(productFormatItems.id, products.productFormatItemId))
    .where(and(sql`${shades.id} <> ${id}`, isNotNull(shades.labL), isNotNull(shades.labA), isNotNull(shades.labB)))
    .orderBy(asc(distance), asc(shades.id))
    .limit(5);
  const links = await listBenchmarkLinks(rows.map(({ shade }) => shade.id));
  return rows.map(({ shade, product, brand, formatItem }) => ({
    ...shade,
    product,
    brand,
    formatItem,
    benchmarkedTo: links.benchmarkedTo.get(shade.id) ?? [],
    benchmarkFor: links.benchmarkFor.get(shade.id) ?? [],
  }));
}

export async function listShadeFilterOptions() {
  const [
    brandsResult,
    productsResult,
    formatsResult,
    undertonesResult,
    seasonsResult,
    hueMunsellsResult,
    familiesResult,
    valuesResult,
    chromasResult,
  ] = await Promise.all([
    db
      .selectDistinct({ value: brands.name })
      .from(shades)
      .innerJoin(products, eq(products.id, shades.productId))
      .innerJoin(brands, eq(brands.id, products.brandId))
      .orderBy(asc(brands.name)),
    db.selectDistinct({ value: products.name }).from(shades).innerJoin(products, eq(products.id, shades.productId)).orderBy(asc(products.name)),
    db
      .selectDistinct({ value: productFormatItems.name })
      .from(shades)
      .innerJoin(products, eq(products.id, shades.productId))
      .innerJoin(productFormatItems, eq(productFormatItems.id, products.productFormatItemId))
      .orderBy(asc(productFormatItems.name)),
    db.selectDistinct({ value: shades.undertone }).from(shades).where(isNotNull(shades.undertone)).orderBy(asc(shades.undertone)),
    db.selectDistinct({ value: shades.season }).from(shades).where(isNotNull(shades.season)).orderBy(asc(shades.season)),
    db.selectDistinct({ value: shades.hueMunsell }).from(shades).where(isNotNull(shades.hueMunsell)).orderBy(asc(shades.hueMunsell)),
    db.selectDistinct({ value: shades.colorFamily }).from(shades).where(isNotNull(shades.colorFamily)).orderBy(asc(shades.colorFamily)),
    db.selectDistinct({ value: shades.valueClass }).from(shades).where(isNotNull(shades.valueClass)).orderBy(asc(shades.valueClass)),
    db.selectDistinct({ value: shades.chromaClass }).from(shades).where(isNotNull(shades.chromaClass)).orderBy(asc(shades.chromaClass)),
  ]);
  const nonNull = <T>(rows: { value: T | null }[]) => rows.map(({ value }) => value).filter((value): value is T => value !== null);
  return {
    brandName: nonNull(brandsResult),
    productName: nonNull(productsResult),
    formatName: nonNull(formatsResult),
    undertones: nonNull(undertonesResult),
    seasons: nonNull(seasonsResult),
    hueMunsells: nonNull(hueMunsellsResult),
    colorFamilies: nonNull(familiesResult),
    valueClasses: nonNull(valuesResult),
    chromaClasses: nonNull(chromasResult),
  };
}

export async function listShadesByIds(ids: string[]) {
  const rows = await db
    .select(view)
    .from(shades)
    .innerJoin(products, eq(products.id, shades.productId))
    .innerJoin(brands, eq(brands.id, products.brandId))
    .innerJoin(productFormatItems, eq(productFormatItems.id, products.productFormatItemId))
    .where(inArray(shades.id, ids));
  return rows.map(({ shade, product, brand, formatItem }) => {
    const { composition: _composition, ...publicShade } = shade;
    return { ...publicShade, product, brand, formatItem };
  });
}

export async function findShade(id: string) {
  const [row] = await db
    .select(view)
    .from(shades)
    .innerJoin(products, eq(products.id, shades.productId))
    .innerJoin(brands, eq(brands.id, products.brandId))
    .innerJoin(productFormatItems, eq(productFormatItems.id, products.productFormatItemId))
    .where(eq(shades.id, id));
  if (!row) fail("NOT_FOUND", "Shade not found", "SHADE_NOT_FOUND");
  const { composition, ...publicShade } = row.shade;
  const [benchmarkedTo, benchmarkFor] = await Promise.all([
    linkedShades(shadeBenchmarks.shadeId, shadeBenchmarks.benchmarkShadeId, id),
    linkedShades(shadeBenchmarks.benchmarkShadeId, shadeBenchmarks.shadeId, id),
  ]);
  return {
    ...publicShade,
    ...(row.brand.isOwn ? { composition } : {}),
    product: row.product,
    brand: row.brand,
    formatItem: row.formatItem,
    benchmarkedTo,
    benchmarkFor,
  };
}

async function listBenchmarkLinks(ids: string[]) {
  const benchmarkedTo = new Map<string, { id: string; name: string; product: string; brand: string }[]>();
  const benchmarkFor = new Map<string, { id: string; name: string; product: string; brand: string }[]>();
  if (ids.length === 0) return { benchmarkedTo, benchmarkFor };
  const rows = await db
    .select({
      shadeId: shadeBenchmarks.shadeId,
      benchmarkShadeId: shadeBenchmarks.benchmarkShadeId,
    })
    .from(shadeBenchmarks)
    .where(or(inArray(shadeBenchmarks.shadeId, ids), inArray(shadeBenchmarks.benchmarkShadeId, ids)));
  const linkedIds = [...new Set(rows.flatMap((row) => [row.shadeId, row.benchmarkShadeId]))];
  const linked = linkedIds.length
    ? await db
        .select({ id: shades.id, name: shades.name, product: products.name, brand: brands.name })
        .from(shades)
        .innerJoin(products, eq(products.id, shades.productId))
        .innerJoin(brands, eq(brands.id, products.brandId))
        .where(inArray(shades.id, linkedIds))
    : [];
  const byId = new Map(linked.map((shade) => [shade.id, shade]));
  const add = (map: typeof benchmarkedTo, key: string, otherId: string) => {
    const other = byId.get(otherId);
    if (other) map.set(key, [...(map.get(key) ?? []), other]);
  };
  for (const { shadeId, benchmarkShadeId } of rows) {
    if (ids.includes(shadeId)) add(benchmarkedTo, shadeId, benchmarkShadeId);
    if (ids.includes(benchmarkShadeId)) add(benchmarkFor, benchmarkShadeId, shadeId);
  }
  return { benchmarkedTo, benchmarkFor };
}

function linkedShades(own: AnyPgColumn, other: AnyPgColumn, id: string) {
  return db
    .select({
      id: shades.id,
      name: shades.name,
      product: products.name,
      brand: brands.name,
    })
    .from(shadeBenchmarks)
    .innerJoin(shades, eq(shades.id, other))
    .innerJoin(products, eq(products.id, shades.productId))
    .innerJoin(brands, eq(brands.id, products.brandId))
    .where(eq(own, id))
    .orderBy(asc(brands.name), asc(shades.name));
}

export async function updateShade(id: string, input: Partial<Omit<ShadeInput, "productId">>) {
  return db.transaction(async (tx) => {
    const [existing] = await tx.select().from(shades).where(eq(shades.id, id)).for("update");
    if (!existing) fail("NOT_FOUND", "Shade not found", "SHADE_NOT_FOUND");
    const [product] = await tx
      .select({ isOwn: brands.isOwn })
      .from(products)
      .innerJoin(brands, eq(brands.id, products.brandId))
      .where(eq(products.id, existing.productId));
    if (input.composition && !product.isOwn) fail("BUSINESS_RULE", "Composition is only allowed for own brands", "EXTERNAL_COMPOSITION");
    const [row] = await tx
      .update(shades)
      .set({
        ...input,
        ...(input.hex
          ? {
              ...colorMetrics(input.hex),
              undertone: null,
              season: null,
              hueMunsell: null,
              colorFamily: null,
              colorSub: null,
              valueClass: null,
              chromaClass: null,
              depthLevel: null,
            }
          : {}),
      })
      .where(eq(shades.id, id))
      .returning();
    const { composition, ...publicShade } = row;
    return { ...publicShade, ...(product.isOwn ? { composition } : {}) };
  });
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
  return db.select({ productId: shades.productId, name: shades.name, sku: shades.sku }).from(shades).where(where);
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
