import type { Priority } from "@color-bank-hub/contracts/common";
import { type PrototypeParams, type PrototypeType, prototypeQuery } from "@color-bank-hub/contracts/prototype";
import { hex } from "@color-bank-hub/contracts/common";
import { useCan } from "@/features/auth/hooks/use-can";
import { readParam } from "@/lib/search-params";
import { useRequests } from "./prototype-queries";

export const PAGE_SIZE = 25;

export type StatusFilter = NonNullable<PrototypeParams["status"]> | "all";

/** Kept in the URL of the list and of the request page, so Back returns to the same list. */
export interface ListSearch {
  scope?: PrototypeParams["scope"];
  /** When empty, the list uses the default status of the user's role (useDefaultStatus). */
  status?: StatusFilter;
  itemId?: number;
  search?: string;
  type?: PrototypeType;
  priority?: Priority;
  requesterId?: string;
  /** YYYY-MM-DD */
  requestedFrom?: string;
  requestedTo?: string;
  page?: number;
  /** Id of the request shown in the summary panel. */
  selected?: string;
  /** Find by color sends this HEX: the page then opens the New request form with it filled in. */
  newHex?: string;
}

export function validateListSearch(params: Record<string, unknown>): ListSearch {
  const fields = prototypeQuery.shape;
  return {
    scope: readParam(fields.scope, params.scope),
    status: params.status === "all" ? "all" : readParam(fields.status, params.status),
    itemId: readParam(fields.productFormatItemId, params.itemId),
    search: readParam(fields.search, params.search),
    type: readParam(fields.type, params.type),
    priority: readParam(fields.priority, params.priority),
    requesterId: readParam(fields.requesterId, params.requesterId),
    requestedFrom: readParam(fields.requestedFrom, params.requestedFrom),
    requestedTo: readParam(fields.requestedTo, params.requestedTo),
    page: readParam(fields.page, params.page),
    selected: typeof params.selected === "string" ? params.selected : undefined,
    newHex: readParam(hex, params.newHex),
  };
}

export function countFilters(filters: ListSearch) {
  // The from and to dates count as one filter.
  const hasDate = !!(filters.requestedFrom || filters.requestedTo);
  return [filters.type, filters.priority, filters.requesterId, hasDate].filter(Boolean).length;
}

/** The list opens on what each role has to do: Admin approves pending requests, R&D formulates, others see all their own requests. */
export function useDefaultStatus(): StatusFilter {
  const canDecide = useCan("prototype:decide");
  const canProcess = useCan("prototype:process");
  if (canDecide) return "pending";
  return canProcess ? "formulating" : "all";
}

export function useRequestList(filters: ListSearch) {
  const canProcess = useCan("prototype:process");
  const defaultStatus = useDefaultStatus();
  const status = filters.status ?? defaultStatus;
  return useRequests({
    scope: canProcess ? (filters.scope ?? "all") : "mine",
    status: status === "all" ? undefined : status,
    productFormatItemId: filters.itemId,
    search: filters.search || undefined,
    type: filters.type,
    priority: filters.priority,
    requesterId: filters.requesterId,
    requestedFrom: filters.requestedFrom,
    requestedTo: filters.requestedTo,
    page: filters.page ?? 1,
    pageSize: PAGE_SIZE,
  });
}
