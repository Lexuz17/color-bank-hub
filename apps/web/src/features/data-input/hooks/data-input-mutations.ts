import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ShadePatch } from "@color-bank-hub/contracts/shade";
import { apiError } from "@/lib/api-error";
import { commitDataInput, editShade, previewDataInput } from "../api/data-input.api";

export function usePreviewDataInput() {
  return useMutation({
    mutationFn: previewDataInput,
    onError: (error) => toast.error(apiError(error)),
  });
}

export function useCommitDataInput() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: commitDataInput,
    onSuccess: async (result) => {
      await Promise.all(["shades", "product-formats", "brands", "products"].map((name) => queryClient.invalidateQueries({ queryKey: [name] })));
      toast.success(`${result.imported} shades imported`);
    },
    onError: (error) => toast.error(apiError(error)),
  });
}

export function useEditShade() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ShadePatch }) => editShade(id, data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["shades"] });
      toast.success("Shade updated");
    },
    onError: (error) => toast.error(apiError(error)),
  });
}
