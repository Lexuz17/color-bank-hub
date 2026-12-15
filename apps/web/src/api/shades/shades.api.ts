import type { Page } from "@color-bank-hub/contracts/common";
import type { Shade, ShadeFilterOptions, ShadeParams } from "@color-bank-hub/contracts/shade";
import { get } from "@/lib/http";

export function getShades(params: ShadeParams, signal?: AbortSignal) {
  return get<Page<Shade>>("/shades", params, signal);
}

export function getShadeFilterOptions(signal?: AbortSignal) {
  return get<ShadeFilterOptions>("/shades/filter-options", undefined, signal);
}

export function getShade(id: string, signal?: AbortSignal) {
  return get<Shade>(`/shades/${id}`, undefined, signal);
}

export function getSimilarShades(id: string, signal?: AbortSignal) {
  return get<Shade[]>(`/shades/${id}/similar`, undefined, signal);
}
