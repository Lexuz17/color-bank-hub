import { benchmarkAllowedWith } from "@color-bank-hub/contracts/catalog";
import { can, type Role } from "@color-bank-hub/contracts/rbac";
import type { ShadeInput, ShadePatch, ShadeQuery } from "@color-bank-hub/contracts/shade";
import type { Executor } from "#api/lib/db.js";
import * as repository from "#api/repositories/shade-repository.js";
import { getFileUrl, verifyUpload } from "#api/services/upload-service.js";

/** Field-level RBAC: strip composition for roles that may not see it. */
function visibleShade<T extends { composition?: unknown }>(shade: T, role: Role) {
  if (can(role, "shade:viewComposition")) return shade;
  const { composition: _composition, ...rest } = shade;
  return rest;
}

type PhotoKeys = { lipPhotoKey: string | null; swatchPhotoKey: string | null };

/** Shades store object keys; clients get signed URLs. */
async function withPhotoUrls<T extends PhotoKeys>(shade: T) {
  return {
    ...shade,
    lipPhotoUrl: await getFileUrl(shade.lipPhotoKey),
    swatchPhotoUrl: await getFileUrl(shade.swatchPhotoKey),
  };
}

async function verifyPhotos(input: Partial<ShadeInput>) {
  for (const key of [input.lipPhotoKey, input.swatchPhotoKey]) if (key) await verifyUpload(key, "shade-photo");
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
  return withPhotoUrls(visibleShade(await repository.findShade(id), role));
}

/** Candidates come from the sub-categories this shade may be benchmarked with, other products only. */
export async function findSimilarShades(id: string) {
  const shade = await repository.findShade(id);
  const { lchL, lchC, lchH } = shade;
  if (lchL === null || lchC === null || lchH === null) return [];
  const codes = benchmarkAllowedWith[shade.formatItem.code] ?? [shade.formatItem.code];
  const similar = await repository.findSimilarShades({ productId: shade.productId, codes, lchL, lchC, lchH });
  return Promise.all(similar.map(withPhotoUrls));
}

export const findShadesForImport = (input: { productIds: string[]; names: string[]; skus: string[] }) => repository.findShadesForImport(input);
export const findBenchmarkCandidates = (names: string[]) => repository.findBenchmarkCandidates(names);

export const createClassifiedShade = repository.createClassifiedShade;
export const createBenchmarks = repository.createBenchmarks;

export async function updateShade(id: string, input: ShadePatch, role: Role) {
  await verifyPhotos(input);
  return withPhotoUrls(visibleShade(await repository.updateShade(id, input), role));
}

/**
 * Stores new classification labels for every shade of a category. The caller owns the transaction and passes the
 * classifier, so this module never reads the classification config.
 */
export const countShadesInFormatItem = (ids: string[], productFormatItemId: number) => repository.countInFormatItem(ids, productFormatItemId);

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
