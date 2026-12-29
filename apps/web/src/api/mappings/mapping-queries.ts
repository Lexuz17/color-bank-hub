import type { MappingParams } from "@color-bank-hub/contracts/mapping";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getMapping, getMappings } from "./mappings.api";

export const useMappings = (params: MappingParams) =>
  useQuery({
    queryKey: ["mappings", "list", params],
    queryFn: ({ signal }) => getMappings(params, signal),
    placeholderData: keepPreviousData,
  });

export const useMapping = (id: string | null) =>
  useQuery({
    queryKey: ["mappings", "detail", id],
    queryFn: ({ signal }) => getMapping(id ?? "", signal),
    enabled: !!id,
  });
