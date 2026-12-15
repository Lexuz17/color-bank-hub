export const shadeFilterFields = [
  { key: "brandName", label: "Brand" },
  { key: "productName", label: "Product name" },
  { key: "formatName", label: "Format" },
  { key: "undertones", label: "Undertone" },
  { key: "seasons", label: "Season" },
  { key: "hueMunsells", label: "Hue Munsell" },
  { key: "colorFamilies", label: "Family" },
  { key: "valueClasses", label: "Value" },
  { key: "chromaClasses", label: "Chroma" },
] as const;

export type ShadeFilterKey = (typeof shadeFilterFields)[number]["key"];
export type ShadeFilters = Record<ShadeFilterKey, string[]>;
export type ShadeFilterOptions = Record<ShadeFilterKey, string[]>;
