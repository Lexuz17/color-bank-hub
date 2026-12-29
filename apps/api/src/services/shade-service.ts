import { benchmarkAllowedWith } from "@color-bank-hub/contracts/catalog";
import { colorMetrics } from "@color-bank-hub/contracts/color";
import { can, type Role } from "@color-bank-hub/contracts/rbac";
import type { NearestQuery, ShadeQuery } from "@color-bank-hub/contracts/shade";
import { fail } from "#api/core/errors.js";
import type { Executor } from "#api/lib/db.js";
import * as repository from "#api/repositories/shade-repository.js";
import { getFileUrl } from "#api/services/upload-service.js";

/** Composition is confidential and exists only for our own shades. */
function visibleShade<T extends { composition: unknown; brand: { isOwn: boolean } }>(shade: T, role: Role) {
  if (shade.brand.isOwn && can(role, "shade:viewComposition")) return shade;
  const { composition: _composition, ...rest } = shade;
  return rest;
}

async function existingShade(id: string) {
  const shade = await repository.findShade(id);
  if (!shade) fail("NOT_FOUND", "Shade not found", "SHADE_NOT_FOUND");
  return shade;
}

type PhotoKeys = { lipPhotoKey: string | null; swatchPhotoKey: string | null };

async function withPhotoUrls<T extends PhotoKeys>(shade: T) {
  return {
    ...shade,
    lipPhotoUrl: await getFileUrl(shade.lipPhotoKey),
    swatchPhotoUrl: await getFileUrl(shade.swatchPhotoKey),
  };
}

export async function listShades(query: ShadeQuery) {
  const page = await repository.listShades(query);
  return { ...page, items: await Promise.all(page.items.map(withPhotoUrls)) };
}

export const listShadeFilterOptions = () => repository.listShadeFilterOptions();

export async function listShadesByIds(ids: string[]) {
  return Promise.all((await repository.listShadesByIds(ids)).map(withPhotoUrls));
}

export async function findShade(id: string, role: Role) {
  return withPhotoUrls(visibleShade(await existingShade(id), role));
}

export async function findSimilarShades(id: string) {
  const shade = await existingShade(id);
  const { lchL, lchC, lchH } = shade;
  if (lchL === null || lchC === null || lchH === null) return [];
  const codes = benchmarkAllowedWith[shade.formatItem.code] ?? [shade.formatItem.code];
  const similar = await repository.findSimilarShades({ productId: shade.productId, codes, lchL, lchC, lchH });
  return Promise.all(similar.map(withPhotoUrls));
}

export async function findNearestShades({ hex, productFormatItemId }: NearestQuery) {
  const target = colorMetrics(hex);
  const [own, external] = await Promise.all([
    repository.findNearestShades(target, { isOwn: true, productFormatItemId }),
    repository.findNearestShades(target, { isOwn: false, productFormatItemId }),
  ]);
  return { own: await Promise.all(own.map(withPhotoUrls)), external: await Promise.all(external.map(withPhotoUrls)) };
}

export const findShadesForImport = (input: { productIds: string[]; names: string[]; skus: string[] }) => repository.findShadesForImport(input);
export const findBenchmarkCandidates = (names: string[]) => repository.findBenchmarkCandidates(names);

export const createClassifiedShade = repository.createClassifiedShade;
export const createBenchmarks = repository.createBenchmarks;

export const updateShade = repository.updateShade;
export const replaceBenchmarks = repository.replaceBenchmarks;

export const countShadesInFormatItem = (ids: string[], productFormatItemId: number) => repository.countInFormatItem(ids, productFormatItemId);

/** The caller passes the classifier: this module must not import classification-config, which imports this one. */
export async function updateShadeLabels(
  tx: Executor,
  productFormatId: number,
  classify: (hex: string) => Record<keyof repository.ShadeLabels, string | null>,
) {
  // shortcut: one UPDATE per shade, batch it when a category holds thousands of shades.
  for (const shade of await repository.listCategoryHexes(tx, productFormatId)) {
    const { undertone, season, hueMunsell, colorFamily, colorSub, valueClass, chromaClass } = classify(shade.hex);
    // The config service only accepts undertone and season labels that are enum values.
    await repository.updateLabels(tx, shade.id, {
      undertone,
      season,
      hueMunsell,
      colorFamily,
      colorSub,
      valueClass,
      chromaClass,
    } as repository.ShadeLabels);
  }
}
