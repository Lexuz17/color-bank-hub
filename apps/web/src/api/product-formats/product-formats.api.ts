import type { ProductFormat } from "@color-bank-hub/contracts/catalog";
import { get, patch } from "@/lib/http";

export function getProductFormats(signal?: AbortSignal) {
  return get<ProductFormat[]>("/product-formats", undefined, signal);
}

export function setCrossBaseBenchmark(id: number, enabled: boolean) {
  return patch<ProductFormat>(`/product-formats/${id}/cross-base-benchmark`, { enabled });
}
