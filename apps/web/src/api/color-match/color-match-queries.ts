import type { NearestPrototypeParams } from "@color-bank-hub/contracts/prototype";
import type { NearestQuery } from "@color-bank-hub/contracts/shade";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getNearestPrototypes, getNearestShades } from "./color-match.api";

export const useNearestShades = (params: NearestQuery, enabled: boolean) =>
  useQuery({
    queryKey: ["shades", "nearest", params],
    queryFn: ({ signal }) => getNearestShades(params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useNearestPrototypes = (params: NearestPrototypeParams, enabled: boolean) =>
  useQuery({
    queryKey: ["prototype-requests", "nearest", params],
    queryFn: ({ signal }) => getNearestPrototypes(params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
