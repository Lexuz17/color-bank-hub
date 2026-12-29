import type {
  FormulationInput,
  PrototypeDetail,
  PrototypeInput,
  PrototypeList,
  PrototypeParams,
  TransitionInput,
} from "@color-bank-hub/contracts/prototype";
import { get, patch, post } from "@/lib/http";

export function getRequests(params: PrototypeParams, signal?: AbortSignal) {
  return get<PrototypeList>("/prototype-requests", params, signal);
}

export function getRequest(id: string, signal?: AbortSignal) {
  return get<PrototypeDetail>(`/prototype-requests/${id}`, undefined, signal);
}

export function createRequest(body: PrototypeInput) {
  return post<PrototypeDetail>("/prototype-requests", body);
}

export function transitionRequest(id: string, body: TransitionInput) {
  return patch<PrototypeDetail>(`/prototype-requests/${id}/status`, body);
}

export function saveFormulation(id: string, body: FormulationInput) {
  return patch<PrototypeDetail>(`/prototype-requests/${id}/formulation`, body);
}

export function completeFormulation(id: string, body: FormulationInput) {
  return post<PrototypeDetail>(`/prototype-requests/${id}/complete`, body);
}
