export interface BrandInput {
  name: string;
  isOwn: boolean;
}

export interface ProductInput {
  brandId: string;
  productFormatItemId: number;
  name: string;
}

export interface Brand {
  id: string;
  name: string;
  isOwn: boolean;
}

export const benchmarkAllowedWith: Record<string, string[]> = {
  V: ["V", "LM"],
  LM: ["LM", "SM"],
  LV: ["LV", "SG"],
  B: ["B"],
  TG: ["TG"],
  TM: ["TM"],
  TW: ["TW"],
  LO: ["LO"],
  BP: ["BP"],
  BL: ["BL"],
  ES: ["ES"],
  EM: ["EM"],
};

// True when the selection mixes formats that cannot be benchmarked together: no one format in it allows all the others.
export const breaksBenchmarkRule = (codes: string[]) =>
  codes.length > 1 && !codes.some((code) => codes.every((other) => benchmarkAllowedWith[code]?.includes(other)));

export interface FormatItem {
  id: number;
  productFormatId: number;
  name: string;
  code: string;
  baseType: string | null;
  count: number;
}

export type BenchmarkSelectionDecision = "same-format" | "warning" | "blocked";

/**
 * Same-sub-category selections map normally. A parent explicitly enabled for
 * cross-base mapping may map different base types with a warning; all other
 * mixed selections are blocked.
 */
export function benchmarkSelectionDecision(
  items: Pick<FormatItem, "id" | "productFormatId" | "baseType">[],
  crossBaseBenchmarkParentIds: ReadonlySet<number>,
): BenchmarkSelectionDecision {
  const uniqueItems = [...new Map(items.map((item) => [item.id, item])).values()];
  if (uniqueItems.length <= 1) return "same-format";

  const parentFormats = new Set(uniqueItems.map((item) => item.productFormatId));
  const baseTypes = new Set(uniqueItems.map((item) => item.baseType));
  const allBaseTypesKnown = uniqueItems.every((item) => item.baseType !== null);

  const [parentFormatId] = parentFormats;
  if (parentFormatId !== undefined && crossBaseBenchmarkParentIds.has(parentFormatId) && allBaseTypesKnown && baseTypes.size > 1) {
    return "warning";
  }
  return "blocked";
}

export interface ProductFormat {
  id: number;
  name: string;
  allowCrossBaseBenchmark: boolean;
  items: FormatItem[];
  count: number;
}
export interface Product {
  id: string;
  brandId: string;
  productFormatItemId: number;
  name: string;
}
