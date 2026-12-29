import { breaksBenchmarkRule } from "@color-bank-hub/contracts/catalog";
import { colorMetrics } from "@color-bank-hub/contracts/color";
import { type ClassificationConfig, classifyColor } from "@color-bank-hub/contracts/color-classification";
import type { CompositionItem, Season, Undertone } from "@color-bank-hub/contracts/common";
import {
  type DataInputCommitResponse,
  type DataInputIssue,
  type DataInputPreviewResponse,
  type DataInputPreviewRow,
  type DataInputRow,
  dataInputRow,
} from "@color-bank-hub/contracts/data-input";
import type { BenchmarkNames, ShadePatch } from "@color-bank-hub/contracts/shade";
import { fail } from "#api/core/errors.js";
import { db } from "#api/lib/db.js";
import type { AuthUser } from "#api/middleware/auth.js";
import { createBrand, findBrandsByNames } from "#api/services/brand-service.js";
import { findActive, findActiveOrNull } from "#api/services/classification-config-service.js";
import { listFormatItemsByCodes } from "#api/services/product-format-service.js";
import { createProduct, findProductsByNames } from "#api/services/product-service.js";
import {
  createBenchmarks,
  createClassifiedShade,
  findBenchmarkCandidates,
  findShade,
  findShadesForImport,
  replaceBenchmarks,
  updateShade,
} from "#api/services/shade-service.js";
import { verifyUpload } from "#api/services/upload-service.js";

// Names match ignoring case and edge spaces, as the lookups in the lower modules do.
const key = (value: string) => value.trim().toLowerCase();
const productKey = (brand: string, product: string) => `${key(brand)}|${key(product)}`;
const shadeKey = (brand: string, product: string, shade: string) => `${productKey(brand, product)}|${key(shade)}`;
const rowProductKey = (row: DataInputRow) => productKey(row.brand, row.productName);
const rowShadeKey = (row: DataInputRow) => shadeKey(row.brand, row.productName, row.shadeName);
const benchmarkKey = ({ brand, product, shade }: BenchmarkNames) => shadeKey(brand, product, shade);

const issue = (path: string, reason: string, message: string): DataInputIssue => ({ path, reason, message });

type Existing = Awaited<ReturnType<typeof loadExisting>>;
type FileRow = { row: number; data: DataInputRow };
type FileClaims = ReturnType<typeof readFileClaims>;
type FindBenchmark = (benchmark: BenchmarkNames) => { isOwn: boolean; code: string } | undefined;

/** What the database already has for these rows, one query per kind. */
async function loadExisting(rows: DataInputRow[]) {
  const [brands, items] = await Promise.all([
    findBrandsByNames(rows.map((row) => row.brand)),
    listFormatItemsByCodes(rows.map((row) => row.subCategoryCode)),
  ]);
  const products = await findProductsByNames(
    brands.map((brand) => brand.id),
    rows.map((row) => row.productName),
  );
  const [shades, benchmarks, configs] = await Promise.all([
    findShadesForImport({
      productIds: products.map((product) => product.id),
      names: rows.map((row) => row.shadeName),
      skus: rows.flatMap((row) => row.sku ?? []),
    }),
    findBenchmarkCandidates(rows.flatMap((row) => (row.benchmarks ?? []).map((benchmark) => benchmark.shade))),
    Promise.all(items.map(async (item) => [item.code, await findActive(item.id)] as const)),
  ]);
  const brandNameById = new Map(brands.map((brand) => [brand.id, brand.name]));
  return {
    brands: new Map(brands.map((brand) => [key(brand.name), brand])),
    products: new Map(products.map((product) => [productKey(brandNameById.get(product.brandId) ?? "", product.name), product])),
    subCategories: new Map(items.map((item) => [item.code, item])),
    configs: new Map(configs),
    shades: new Set(shades.map((shade) => `${shade.productId}|${key(shade.name)}`)),
    skus: new Set(shades.map((shade) => shade.sku)),
    benchmarks: new Map(benchmarks.map((shade) => [shadeKey(shade.brand, shade.product, shade.name), shade])),
  };
}

/** The first row that names each brand, product, shade and SKU. A later row that disagrees with it is the one in error. */
function readFileClaims(fileRows: FileRow[]) {
  const firstBy = (keyOf: (data: DataInputRow) => string | undefined) => {
    const first = new Map<string | undefined, FileRow>();
    for (const fileRow of fileRows) {
      const id = keyOf(fileRow.data);
      if (!first.has(id)) first.set(id, fileRow);
    }
    return first;
  };
  return {
    brands: firstBy((data) => key(data.brand)),
    products: firstBy(rowProductKey),
    shades: firstBy(rowShadeKey),
    skus: firstBy((data) => data.sku),
  };
}

function checkSubCategory({ subCategoryCode }: DataInputRow, existing: Existing) {
  if (existing.subCategories.has(subCategoryCode)) return [];
  return [issue("subCategoryCode", "UNKNOWN_SUB_CATEGORY", `Sub-category "${subCategoryCode}" does not exist`)];
}

function checkOrigin({ brand, origin }: DataInputRow, existing: Existing, claims: FileClaims) {
  const stored = existing.brands.get(key(brand));
  const storedOrigin = stored && (stored.isOwn ? "own" : "external");
  const knownOrigin = storedOrigin ?? claims.brands.get(key(brand))?.data.origin;
  if (!knownOrigin || knownOrigin === origin) return [];
  return [issue("origin", "BRAND_ORIGIN_MISMATCH", `Brand "${brand}" is ${knownOrigin}, not ${origin}`)];
}

function checkProductFormat(data: DataInputRow, existing: Existing, claims: FileClaims) {
  const stored = existing.products.get(rowProductKey(data));
  const subCategory = existing.subCategories.get(data.subCategoryCode);
  const isMismatch = stored
    ? subCategory !== undefined && stored.productFormatItemId !== subCategory.id
    : claims.products.get(rowProductKey(data))?.data.subCategoryCode !== data.subCategoryCode;
  if (!isMismatch) return [];
  return [issue("subCategoryCode", "PRODUCT_FORMAT_MISMATCH", `Product "${data.productName}" already has another sub-category`)];
}

function checkShadeName({ row, data }: FileRow, existing: Existing, claims: FileClaims) {
  const product = existing.products.get(rowProductKey(data));
  if (product && existing.shades.has(`${product.id}|${key(data.shadeName)}`))
    return [issue("shadeName", "DUPLICATE_SHADE", "This shade already exists in the product")];
  const first = claims.shades.get(rowShadeKey(data));
  if (!first || first.row === row) return [];
  return [issue("shadeName", "DUPLICATE_SHADE", `Same shade as row ${first.row}`)];
}

function checkSku({ row, data }: FileRow, existing: Existing, claims: FileClaims) {
  if (!data.sku) return [];
  if (existing.skus.has(data.sku)) return [issue("sku", "DUPLICATE_SKU", "SKU already exists")];
  const first = claims.skus.get(data.sku);
  if (!first || first.row === row) return [];
  return [issue("sku", "DUPLICATE_SKU", `Same SKU as row ${first.row}`)];
}

function checkCompositionTotal(composition: CompositionItem[] = []) {
  const total = composition.reduce((sum, entry) => sum + entry.percentage, 0);
  if (total <= 100.000001) return [];
  return [issue("composition", "COMPOSITION_OVER_100", `Composition adds up to ${total}%, the maximum is 100%`)];
}

function checkDuplicateColorant(composition: CompositionItem[] = []) {
  const names = composition.map((entry) => key(entry.name));
  const repeated = composition.find((_, index) => names.indexOf(names[index]) !== index);
  return repeated ? [issue("composition", "DUPLICATE_COLORANT", `${repeated.name} is listed more than once`)] : [];
}

const benchmarkLabel = ({ brand, product, shade }: BenchmarkNames) => `"${brand} ${product} ${shade}"`;

function checkDuplicateBenchmark(benchmarks: BenchmarkNames[]) {
  const keys = benchmarks.map(benchmarkKey);
  const repeated = benchmarks.find((_, index) => keys.indexOf(keys[index]) !== index);
  return repeated ? [issue("benchmarks", "DUPLICATE_BENCHMARK", `Benchmark ${benchmarkLabel(repeated)} is listed more than once`)] : [];
}

function checkBenchmarks(benchmarks: BenchmarkNames[], findBenchmark: FindBenchmark) {
  const notUsable = benchmarks.flatMap((benchmark) => {
    const target = findBenchmark(benchmark);
    if (target && !target.isOwn) return [];
    const problem = target ? "must be an external shade" : "is not in the database or in this file";
    return issue("benchmarks", "BENCHMARK_NOT_FOUND", `Benchmark ${benchmarkLabel(benchmark)} ${problem}`);
  });
  return [...checkDuplicateBenchmark(benchmarks), ...notUsable];
}

function warnBenchmarkFormats(code: string, benchmarks: BenchmarkNames[], findBenchmark: FindBenchmark) {
  return benchmarks.flatMap((benchmark) => {
    const target = findBenchmark(benchmark);
    if (!target || target.isOwn || !breaksBenchmarkRule([code, target.code])) return [];
    const message = `This sub-category is not normally benchmarked against the sub-category of ${benchmarkLabel(benchmark)}`;
    return issue("benchmarks", "BENCHMARK_FORMAT_NOT_ALLOWED", message);
  });
}

function computeLabels(data: DataInputRow, existing: Existing): DataInputPreviewRow["computed"] {
  const config = existing.configs.get(data.subCategoryCode);
  if (!config) return undefined;
  const { colorFamily, undertone, season, valueClass, chromaClass } = classifyColor(data.hex, config);
  return {
    colorFamily,
    undertone,
    season,
    valueClass,
    chromaClass,
    isNewBrand: !existing.brands.has(key(data.brand)),
    isNewProduct: !existing.products.has(rowProductKey(data)),
  };
}

function checkRow(fileRow: FileRow, existing: Existing, claims: FileClaims): DataInputPreviewRow {
  const { row, data } = fileRow;
  const benchmarks = data.benchmarks ?? [];
  // A benchmark may be another row of the file, also one further down.
  const findBenchmark: FindBenchmark = (benchmark) => {
    const inFile = claims.shades.get(benchmarkKey(benchmark))?.data;
    return inFile ? { isOwn: inFile.origin === "own", code: inFile.subCategoryCode } : existing.benchmarks.get(benchmarkKey(benchmark));
  };
  const errors = [
    ...checkSubCategory(data, existing),
    ...checkOrigin(data, existing, claims),
    ...checkProductFormat(data, existing, claims),
    ...checkShadeName(fileRow, existing, claims),
    ...checkSku(fileRow, existing, claims),
    ...checkCompositionTotal(data.composition),
    ...checkDuplicateColorant(data.composition),
    ...checkBenchmarks(benchmarks, findBenchmark),
  ];
  const warnings = warnBenchmarkFormats(data.subCategoryCode, benchmarks, findBenchmark);
  return { row, valid: errors.length === 0, errors, warnings, computed: computeLabels(data, existing) };
}

async function analyze(rawRows: unknown[]) {
  const parsed = rawRows.map((raw, index) => ({ row: index + 1, result: dataInputRow.safeParse(raw) }));
  const fileRows = parsed.flatMap(({ row, result }) => (result.success ? [{ row, data: result.data }] : []));
  const rows = fileRows.map((fileRow) => fileRow.data);
  const existing = await loadExisting(rows);
  const claims = readFileClaims(fileRows);

  const checked = parsed.map(({ row, result }): DataInputPreviewRow => {
    if (result.success) return checkRow({ row, data: result.data }, existing, claims);
    const errors = result.error.issues.map((zodIssue) => issue(zodIssue.path.join("."), "VALIDATION_ERROR", zodIssue.message));
    return { row, valid: false, errors, warnings: [] };
  });

  const preview: DataInputPreviewResponse = {
    valid: checked.every((row) => row.valid),
    rowCount: checked.length,
    validCount: checked.filter((row) => row.valid).length,
    newBrandCount: [...claims.brands.keys()].filter((id) => id && !existing.brands.has(id)).length,
    newProductCount: [...claims.products.keys()].filter((id) => id && !existing.products.has(id)).length,
    rows: checked,
  };
  return { preview, rows, existing };
}

/** Checks every row and returns every error at once. Reads only: nothing is saved. */
export async function previewDataInput(rawRows: unknown[]): Promise<DataInputPreviewResponse> {
  return (await analyze(rawRows)).preview;
}

/** Saves everything or nothing: it checks all rows again, then creates brands, products, shades and benchmarks in one transaction. */
export async function commitDataInput(rawRows: unknown[], user: AuthUser): Promise<DataInputCommitResponse> {
  const { preview, rows, existing } = await analyze(rawRows);
  if (!preview.valid) fail("BUSINESS_RULE", "Import contains invalid rows. Preview and correct all rows before committing.", "IMPORT_INVALID");
  const photoKeys = new Set(rows.flatMap((row) => [row.lipPhotoKey ?? [], row.swatchPhotoKey ?? []].flat()));
  await Promise.all([...photoKeys].map((photoKey) => verifyUpload(photoKey, "shade-photo")));

  // shortcut: two people creating the same new brand or product at once hit the unique index and one fails; retry then.
  return db.transaction(async (tx) => {
    const brandIds = new Map([...existing.brands].map(([id, brand]) => [id, brand.id]));
    const productIds = new Map([...existing.products].map(([id, product]) => [id, product.id]));
    const shadeIds = new Map<string, string>();

    for (const row of rows) {
      const { origin, brand, productName, subCategoryCode, shadeName, benchmarks: _benchmarks, ...fields } = row;
      const subCategory = existing.subCategories.get(subCategoryCode);
      const config = existing.configs.get(subCategoryCode);
      if (!subCategory || !config) fail("BUSINESS_RULE", `Sub-category "${subCategoryCode}" has no active config`, "UNKNOWN_SUB_CATEGORY");

      const brandId = brandIds.get(key(brand)) ?? (await createBrand(tx, { name: brand, isOwn: origin === "own" })).id;
      brandIds.set(key(brand), brandId);
      const productId =
        productIds.get(rowProductKey(row)) ?? (await createProduct(tx, { brandId, productFormatItemId: subCategory.id, name: productName })).id;
      productIds.set(rowProductKey(row), productId);

      const labels = classifyColor(row.hex, config);
      const shadeId = await createClassifiedShade(tx, { ...fields, productId, name: shadeName, ...labels, createdBy: user.id });
      shadeIds.set(rowShadeKey(row), shadeId);
    }

    // Benchmarks last: a row may point to a shade that comes later in the file.
    const links = rows.flatMap((row) => {
      const shadeId = shadeIds.get(rowShadeKey(row));
      return (row.benchmarks ?? []).flatMap((benchmark) => {
        const id = benchmarkKey(benchmark);
        const benchmarkShadeId = shadeIds.get(id) ?? existing.benchmarks.get(id)?.id;
        return shadeId && benchmarkShadeId ? [{ shadeId, benchmarkShadeId }] : [];
      });
    });
    await createBenchmarks(tx, links);
    return { imported: rows.length, createdBrands: preview.newBrandCount, createdProducts: preview.newProductCount };
  });
}

/** Numbers and labels of a HEX. Without active rules the labels are empty, as the old ones no longer fit the color. */
function colorValues(hex: string, config: ClassificationConfig | null) {
  if (!config) {
    const noLabels = { undertone: null, season: null, hueMunsell: null, colorFamily: null, colorSub: null, valueClass: null, chromaClass: null };
    return { ...colorMetrics(hex), ...noLabels };
  }
  const { undertone, season, ...values } = classifyColor(hex, config);
  // The config service only accepts undertone and season labels that are enum values.
  return { ...values, undertone: undertone as Undertone | null, season: season as Season | null };
}

async function checkUniqueShade(id: string, productId: string, { name, sku }: ShadePatch) {
  const matches = await findShadesForImport({ productIds: [productId], names: name ? [name] : [], skus: sku ? [sku] : [] });
  const others = matches.filter((shade) => shade.id !== id);
  if (name && others.some((shade) => shade.productId === productId && key(shade.name) === key(name)))
    fail("CONFLICT", "This shade name already exists in the product", "DUPLICATE_SHADE");
  if (sku && others.some((shade) => shade.sku === sku)) fail("CONFLICT", "SKU already exists", "DUPLICATE_SKU");
}

function failOnIssue(issues: DataInputIssue[]) {
  if (issues.length > 0) fail("BUSINESS_RULE", issues[0].message, issues[0].reason);
}

async function findBenchmarkIds(benchmarks: BenchmarkNames[]) {
  const candidates = await findBenchmarkCandidates(benchmarks.map((benchmark) => benchmark.shade));
  const candidateByKey = new Map(candidates.map((shade) => [shadeKey(shade.brand, shade.product, shade.name), shade]));
  failOnIssue(checkBenchmarks(benchmarks, (benchmark) => candidateByKey.get(benchmarkKey(benchmark))));
  return benchmarks.flatMap((benchmark) => candidateByKey.get(benchmarkKey(benchmark))?.id ?? []);
}

/** Manage Database: edits one shade. A new HEX gets new numbers and new labels from the active rules of its category. */
export async function editShade(id: string, { benchmarks, ...input }: ShadePatch, user: AuthUser) {
  const shade = await findShade(id, user.role);
  if (!shade.brand.isOwn && input.composition?.length) fail("BUSINESS_RULE", "Composition is only allowed for own brands", "EXTERNAL_COMPOSITION");
  if (!shade.brand.isOwn && benchmarks?.length) fail("BUSINESS_RULE", "Only a shade of an own brand can have benchmarks", "BENCHMARK_DIRECTION");
  // The schema already checked the total.
  failOnIssue(checkDuplicateColorant(input.composition));
  await checkUniqueShade(id, shade.productId, input);
  const benchmarkIds = benchmarks && (await findBenchmarkIds(benchmarks));
  for (const photoKey of [input.lipPhotoKey, input.swatchPhotoKey]) if (photoKey) await verifyUpload(photoKey, "shade-photo");

  const config = await findActiveOrNull(shade.formatItem.id);
  const values = { ...input, ...(input.hex ? colorValues(input.hex, config) : {}) };
  await db.transaction(async (tx) => {
    // Benchmarks are stored in another table, so there may be nothing to change on the shade itself.
    if (Object.keys(values).length > 0) await updateShade(tx, id, values);
    if (benchmarkIds) await replaceBenchmarks(tx, id, benchmarkIds);
  });
  return findShade(id, user.role);
}
