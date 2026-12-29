import { useNavigate, useSearch } from "@tanstack/react-router";
import { PlusIcon, TriangleAlertIcon } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { PageShell } from "@/components/layout/page-shell";
import { FilterChip } from "@/components/shared/filter-chip";
import { ApiError, ResultsPagination } from "@/components/shared/request-feedback";
import { EmptyState, LoadingState, PageToolbar, SearchInput } from "@/components/shared/workspace-components";
import { Button } from "@/components/ui/button";
import { useCan } from "@/features/auth/hooks/use-can";
import { countFilters, PAGE_SIZE, type ReportSearch, useReportList } from "../hooks/report-list";
import { NewReportDialog } from "./new-report-dialog";
import { ReportCard } from "./report-card";
import { ReportFilters } from "./report-filters";
import { ReportSidebar } from "./report-sidebar";

const chips: { status: ReportSearch["status"]; label: string }[] = [
  { status: undefined, label: "All" },
  { status: "pending", label: "Pending" },
  { status: "resolved", label: "Resolved" },
  { status: "closed", label: "Closed" },
  { status: "rejected", label: "Rejected" },
];

export function ReportPage() {
  const canCreate = useCan("report:create");
  const canSeeAll = useCan("report:resolve");
  const navigate = useNavigate({ from: "/report/" });
  const filters = useSearch({ from: "/_authenticated/report/" });
  // Kept here as well: the URL updates too late for a text box, the cursor would jump while typing.
  const [searchText, setSearchText] = useState(filters.search ?? "");
  const [isCreating, setIsCreating] = useState(false);
  const deferredSearch = useDeferredValue(searchText.trim());

  const listFilters = { ...filters, search: deferredSearch };
  const reports = useReportList(listFilters);
  const counts = reports.data?.counts;
  // Scope is a view, not a filter: Reset keeps it.
  const isFiltered = !!(filters.status || filters.issueType || searchText || countFilters(filters));

  /** Writes to the URL, so Back from a report returns to the same list. A changed filter starts on page 1. */
  const changeFilters = (patch: ReportSearch) => void navigate({ search: (current) => ({ ...current, page: undefined, ...patch }), replace: true });

  const changeSearch = (text: string) => {
    setSearchText(text);
    changeFilters({ search: text.trim() || undefined });
  };

  const resetFilters = () => {
    setSearchText("");
    void navigate({ search: { scope: filters.scope }, replace: true });
  };

  // The search box leads the URL, so links use its text.
  const linkFilters = { ...filters, search: searchText.trim() || undefined };

  return (
    <PageShell section="Report" sidebar={<ReportSidebar filters={listFilters} onChange={changeFilters} />}>
      <div className="flex min-h-full flex-col">
        <PageToolbar
          title={canSeeAll && filters.scope !== "mine" ? "All reports" : "My reports"}
          description={canSeeAll && counts?.pending ? `${counts.pending} waiting for review` : undefined}
        >
          {canCreate && (
            <Button onClick={() => setIsCreating(true)}>
              <PlusIcon /> New report
            </Button>
          )}
        </PageToolbar>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {chips.map(({ status, label }) => (
              <FilterChip
                key={label}
                label={label}
                count={counts?.[status ?? "all"] ?? 0}
                active={filters.status === status}
                onClick={() => changeFilters({ status })}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput className="w-52" placeholder="Search reports…" value={searchText} onValueChange={changeSearch} />
            <ReportFilters filters={filters} reporters={reports.data?.reporters ?? []} onApply={changeFilters} />
            {isFiltered && (
              <button
                type="button"
                className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                onClick={resetFilters}
              >
                Reset
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-3 bg-muted/30 p-5">
          {reports.isPending ? (
            <LoadingState label="Loading reports…" />
          ) : reports.isError ? (
            <ApiError error={reports.error} retry={() => void reports.refetch()} />
          ) : reports.data.items.length === 0 ? (
            <EmptyState icon={TriangleAlertIcon} title="No reports found" description="Submit a report or change the filters." />
          ) : (
            reports.data.items.map((report) => <ReportCard key={report.id} report={report} showReporter={canSeeAll} filters={linkFilters} />)
          )}
        </div>
        {/* Always at the bottom of the list area, however many reports there are. */}
        {reports.data && (
          <div className="sticky bottom-0 z-10 border-t bg-background px-5">
            <ResultsPagination
              page={filters.page ?? 1}
              total={reports.data.pagination.total}
              pageSize={PAGE_SIZE}
              onPageChange={(page) => changeFilters({ page })}
              disabled={reports.isFetching}
            />
          </div>
        )}
      </div>
      <NewReportDialog
        open={isCreating}
        onOpenChange={setIsCreating}
        // Without the filters, so the new report is in the list when the user goes back.
        onCreated={(id) => void navigate({ to: "/report/$reportId", params: { reportId: id }, search: { scope: filters.scope } })}
      />
    </PageShell>
  );
}
