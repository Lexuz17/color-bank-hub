import type { ShadeFilterOptions } from "@color-bank-hub/contracts/shade";

export type ShadeFilterKey = keyof ShadeFilterOptions;
export type ShadeFilters = Record<ShadeFilterKey, string[]>;

export const noShadeFilters: ShadeFilters = {
  brandNames: [],
  productNames: [],
  formatNames: [],
  undertones: [],
  seasons: [],
  hueMunsells: [],
  colorFamilies: [],
  valueClasses: [],
  chromaClasses: [],
};
