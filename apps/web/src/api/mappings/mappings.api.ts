import type { MappingDetail, MappingList, MappingParams } from "@color-bank-hub/contracts/mapping";
import { get } from "@/lib/http";

export function getMappings(params: MappingParams, signal?: AbortSignal) {
  return get<MappingList>("/mappings", params, signal);
}

export function getMapping(id: string, signal?: AbortSignal) {
  return get<MappingDetail>(`/mappings/${id}`, undefined, signal);
}
