import { shadeQuery } from "@color-bank-hub/contracts/shade";
import { readParam } from "@/lib/search-params";

const methods = ["upload", "manual", "manage"] as const;
type Method = (typeof methods)[number];

/** The open part of Data Input, kept in the URL so a reload stays there. */
export interface DataInputSearch {
  /** Left out: File Upload. */
  method?: Method;
  /** Manage Database: only this sub-category. */
  itemId?: number;
}

export function validateDataInputSearch(params: Record<string, unknown>): DataInputSearch {
  return {
    method: methods.find((method) => method === params.method),
    itemId: readParam(shadeQuery.shape.productFormatItemId, params.itemId),
  };
}
