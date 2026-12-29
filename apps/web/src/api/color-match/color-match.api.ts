import type { NearestPrototype, NearestPrototypeParams } from "@color-bank-hub/contracts/prototype";
import type { NearestQuery, NearestShades } from "@color-bank-hub/contracts/shade";
import { get } from "@/lib/http";

export function getNearestShades(params: NearestQuery, signal?: AbortSignal) {
  return get<NearestShades>("/shades/nearest", params, signal);
}

export function getNearestPrototypes(params: NearestPrototypeParams, signal?: AbortSignal) {
  return get<NearestPrototype[]>("/prototype-requests/nearest", params, signal);
}
