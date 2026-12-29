import type { Priority } from "@color-bank-hub/contracts/common";
import { type ListReportsParams, listReportsRequest, type ReportIssueType, type ReportStatus } from "@color-bank-hub/contracts/report";
import { useReports } from "@/api/reports/report-queries";
import { useCan } from "@/features/auth/hooks/use-can";
import { readParam } from "@/lib/search-params";

export const PAGE_SIZE = 20;

/** Kept in the URL of the list and of the report page, so Back returns to the same list. */
export interface ReportSearch {
  scope?: ListReportsParams["scope"];
  status?: ReportStatus;
  issueType?: ReportIssueType;
  search?: string;
  priority?: Priority;
  reporterId?: string;
  /** YYYY-MM-DD */
  reportedFrom?: string;
  reportedTo?: string;
  page?: number;
}

export function validateReportSearch(params: Record<string, unknown>): ReportSearch {
  const fields = listReportsRequest.shape;
  return {
    scope: readParam(fields.scope, params.scope),
    status: readParam(fields.status, params.status),
    issueType: readParam(fields.issueType, params.issueType),
    search: readParam(fields.search, params.search),
    priority: readParam(fields.priority, params.priority),
    reporterId: readParam(fields.reporterId, params.reporterId),
    reportedFrom: readParam(fields.reportedFrom, params.reportedFrom),
    reportedTo: readParam(fields.reportedTo, params.reportedTo),
    page: readParam(fields.page, params.page),
  };
}

export function countFilters(filters: ReportSearch) {
  // The from and to dates count as one filter.
  const hasDate = !!(filters.reportedFrom || filters.reportedTo);
  return [filters.priority, filters.reporterId, hasDate].filter(Boolean).length;
}

export function useReportList(filters: ReportSearch) {
  const canSeeAll = useCan("report:resolve");
  return useReports({
    scope: canSeeAll ? (filters.scope ?? "all") : "mine",
    status: filters.status,
    issueType: filters.issueType,
    search: filters.search || undefined,
    priority: filters.priority,
    reporterId: filters.reporterId,
    reportedFrom: filters.reportedFrom,
    reportedTo: filters.reportedTo,
    page: filters.page ?? 1,
    pageSize: PAGE_SIZE,
  });
}
