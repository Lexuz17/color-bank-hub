import { z } from "zod";
import type { Brand, FormatItem, Product } from "./catalog.js";
import {
  type CompositionItem,
  type Season,
  type Undertone,
  composition,
  hex,
  name,
  pagination,
  season,
  splitList,
  undertone,
  uuid,
} from "./common.js";

export const shadeInput = z
  .object({
    productId: uuid,
    sku: name.optional(),
    name,
    hex,
    ingredientsInci: z.string().trim().max(20000).optional(),
    mayContain: z.string().max(20000).optional(),
    lipPhotoKey: z.string().max(500).optional(),
    swatchPhotoKey: z.string().max(500).optional(),
    composition: composition.optional(),
  })
  .strict();
export type ShadeInput = z.infer<typeof shadeInput>;

export const benchmarkNames = z.object({ brand: name, product: name, shade: name }).strict();
export type BenchmarkNames = z.infer<typeof benchmarkNames>;

/** A field left out stays as it is, null clears it. */
export const shadePatch = z
  .object({
    name,
    sku: name.nullable(),
    hex,
    ingredientsInci: z.string().trim().min(1).max(20000),
    mayContain: z.string().trim().max(20000).nullable(),
    /** Composition and benchmarks: the full list, own shades only. */
    composition: composition,
    benchmarks: z.array(benchmarkNames).max(20),
    lipPhotoKey: z.string().max(500).nullable(),
    swatchPhotoKey: z.string().max(500).nullable(),
  })
  .strict()
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field");
export type ShadePatch = z.infer<typeof shadePatch>;

export const shadeSort = z.enum([
  "brand",
  "product",
  "format",
  "name",
  "sku",
  "undertone",
  "season",
  "hueMunsell",
  "colorFamily",
  "valueClass",
  "chromaClass",
  "hue",
  "lightness",
  "lchL",
  "lchC",
  "lchH",
  "labA",
  "labB",
  "createdAt",
]);
export type ShadeSort = z.infer<typeof shadeSort>;

export const shadeQuery = pagination.extend({
  search: z.string().trim().max(255).optional(),
  brandId: uuid.optional(),
  productId: uuid.optional(),
  productFormatId: z.coerce.number().int().positive().optional(),
  productFormatItemId: z.coerce.number().int().positive().optional(),
  productFormatItemIds: z.preprocess(splitList, z.array(z.coerce.number().int().positive()).max(100)).optional(),
  brandNames: z.preprocess(splitList, z.array(name).max(20)).optional(),
  productNames: z.preprocess(splitList, z.array(name).max(20)).optional(),
  formatNames: z.preprocess(splitList, z.array(name).max(20)).optional(),
  undertones: z.preprocess(splitList, z.array(undertone).max(3)).optional(),
  seasons: z.preprocess(splitList, z.array(season).max(5)).optional(),
  hueMunsells: z.preprocess(splitList, z.array(name).max(20)).optional(),
  colorFamilies: z.preprocess(splitList, z.array(name).max(20)).optional(),
  valueClasses: z.preprocess(splitList, z.array(name).max(20)).optional(),
  chromaClasses: z.preprocess(splitList, z.array(name).max(20)).optional(),
  origin: z.enum(["own", "external"]).optional(),
  sort: shadeSort.default("name"),
  direction: z.enum(["asc", "desc"]).default("asc"),
});
export type ShadeQuery = z.infer<typeof shadeQuery>;
export type ShadeParams = z.input<typeof shadeQuery>;

export interface ShadeFilterOptions {
  brandNames: string[];
  productNames: string[];
  formatNames: string[];
  undertones: Undertone[];
  seasons: Season[];
  hueMunsells: string[];
  colorFamilies: string[];
  valueClasses: string[];
  chromaClasses: string[];
}

export interface StoredShade {
  id: string;
  productId: string;
  sku: string | null;
  name: string;
  hex: string;
  undertone: Undertone | null;
  season: Season | null;
  hueMunsell: string | null;
  colorFamily: string | null;
  valueClass: string | null;
  chromaClass: string | null;
  hslH: number | null;
  hslS: number | null;
  hslL: number | null;
  labL: number | null;
  labA: number | null;
  labB: number | null;
  lchL: number | null;
  lchC: number | null;
  lchH: number | null;
  lipPhotoKey: string | null;
  swatchPhotoKey: string | null;
  /** Signed URLs. */
  lipPhotoUrl: string | null;
  swatchPhotoUrl: string | null;
  ingredientsInci: string | null;
  mayContain: string | null;
  /** Only for own shades, and for roles with shade:viewComposition. */
  composition?: CompositionItem[] | null;
}

export const nearestQuery = z.object({
  hex,
  productFormatItemId: z.coerce.number().int().positive().optional(),
});
export type NearestQuery = z.infer<typeof nearestQuery>;

/** Nearest first. */
export interface NearestShades {
  own: Shade[];
  external: Shade[];
}

export interface ShadeRef {
  id: string;
  name: string;
  product: string;
  brand: string;
}

export interface Shade extends StoredShade {
  product: Product;
  brand: Brand;
  formatItem: Omit<FormatItem, "count">;
  /** External shades. */
  benchmarkedTo?: ShadeRef[];
  /** Own shades. */
  benchmarkFor?: ShadeRef[];
}
