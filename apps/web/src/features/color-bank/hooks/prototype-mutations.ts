import type { FormulationInput, TransitionInput } from "@color-bank-hub/contracts/prototype";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiError, apiErrorReason } from "@/lib/api-error";
import { completeFormulation, createRequest, saveFormulation, transitionRequest } from "../api/prototypes.api";

export function useCreateRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createRequest,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["prototype-requests"] });
      toast.success("Prototype request submitted");
    },
    onError: (error) => toast.error(apiError(error)),
  });
}

export function useTransitionRequest(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: TransitionInput) => transitionRequest(id, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["prototype-requests"] });
      toast.success("Request updated");
    },
    onError: (error) => toast.error(apiError(error)),
  });
}

export function useSaveFormulation(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: FormulationInput) => saveFormulation(id, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["prototype-requests"] });
      toast.success("Formulation saved");
    },
    onError: (error) => toast.error(apiError(error)),
  });
}

export function useCompleteFormulation(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: FormulationInput) => completeFormulation(id, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["prototype-requests"] });
      toast.success("Result uploaded");
    },
    onError: (error) => {
      // The form shows this one under the result photos.
      if (apiErrorReason(error) === "RESULT_REQUIRED") return;
      toast.error(apiError(error));
    },
  });
}
