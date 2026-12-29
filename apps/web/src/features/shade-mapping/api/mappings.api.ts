import type { Mapping, MappingInput } from "@color-bank-hub/contracts/mapping";
import { patch, post } from "@/lib/http";

export function createMapping(body: MappingInput) {
  return post<Mapping>("/mappings", body);
}

export function updateMapping(id: string, body: MappingInput) {
  return patch<Mapping>(`/mappings/${id}`, body);
}
