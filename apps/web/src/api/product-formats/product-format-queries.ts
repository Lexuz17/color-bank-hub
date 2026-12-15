import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getProductFormats, setCrossBaseBenchmark } from "./product-formats.api";

export const useProductFormats = () =>
  useQuery({
    queryKey: ["product-formats", "list"],
    queryFn: ({ signal }) => getProductFormats(signal),
  });

export function useSetCrossBaseBenchmark() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, enabled }: { id: number; enabled: boolean }) => setCrossBaseBenchmark(id, enabled),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["product-formats", "list"] }),
  });
}
