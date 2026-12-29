import { useNavigate, useSearch } from "@tanstack/react-router";
import { PaletteIcon, PlusIcon } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { PageShell } from "@/components/layout/page-shell";
import { FilterChip } from "@/components/shared/filter-chip";
import { ApiError, ResultsPagination } from "@/components/shared/request-feedback";
import { EmptyState, LoadingState, PageToolbar, SearchInput } from "@/components/shared/workspace-components";
import { Button } from "@/components/ui/button";
import { useCan } from "@/features/auth/hooks/use-can";
import { countFilters, type ListSearch, PAGE_SIZE, useDefaultStatus, useRequestList } from "../hooks/request-list";
import { NewPrototypeRequestDialog } from "./new-prototype-request-dialog";
import { PrototypeRequestRow } from "./prototype-request-row";
import { PrototypeRequestSummary } from "./prototype-request-summary";
import { RequestFilters } from "./request-filters";
import { RequestSidebar } from "./request-sidebar";

const chips: { status: "all" | "pending" | "approved" | "formulating" | "closed"; label: string }[] = [
  { status: "all", label: "All" },
  { status: "pending", label: "Pending" },
  { status: "approved", label: "Approved" },
  { status: "formulating", label: "Formulating" },
  { status: "closed", label: "Closed" },
];

export function ColorBankPage() {
  const canCreate = useCan("prototype:create");
  const canProcess = useCan("prototype:process");
  const canDecide = useCan("prototype:decide");
  const navigate = useNavigate({ from: "/color-bank/" });
  const filters = useSearch({ from: "/_authenticated/color-bank/" });
  // Kept here as well: the URL updates too late for a text box, the cursor would jump while typing.
  const [searchText, setSearchText] = useState(filters.search ?? "");
  const [isCreating, setIsCreating] = useState(canCreate && !!filters.newHex);
  const deferredSearch = useDeferredValue(searchText.trim());

  const defaultStatus = useDefaultStatus();
  const status = filters.status ?? defaultStatus;
  const listFilters = { ...filters, search: deferredSearch };
  const requests = useRequestList(listFilters);
  const items = requests.data?.items ?? [];
  const counts = requests.data?.counts;
  // A request that left the list (approved while it shows Pending) gives its place to the first one.
  const selected = items.find((item) => item.id === filters.selected) ?? items[0];
  // Scope is a view, not a filter: Reset keeps it.
  const isFiltered = !!(status !== defaultStatus || filters.itemId || searchText || countFilters(filters));

  /** Writes to the URL, so Back from a request returns to the same list. A changed filter starts on page 1. */
  const changeFilters = (patch: ListSearch) =>
    void navigate({ search: (current) => ({ ...current, page: undefined, selected: undefined, ...patch }), replace: true });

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
  const summary = selected && <PrototypeRequestSummary key={`${selected.id}:${selected.status}`} request={selected} filters={linkFilters} />;

  return (
    <PageShell
      section="Color Bank"
      sidebar={<RequestSidebar filters={listFilters} onChange={changeFilters} />}
      detailPanel={
        summary ?? (
          <div className="flex h-full flex-col">
            <EmptyState icon={PaletteIcon} title="Request summary" description="Select a request to see its summary." />
          </div>
        )
      }
    >
      <div className="flex min-h-full flex-col">
        <PageToolbar
          title={canProcess && filters.scope !== "mine" ? "All requests" : "My requests"}
          description={canDecide && counts?.pending ? `${counts.pending} awaiting admin action` : undefined}
        >
          {canCreate && (
            <Button onClick={() => setIsCreating(true)}>
              <PlusIcon /> New request
            </Button>
          )}
        </PageToolbar>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {chips.map((chip) => (
              <FilterChip
                key={chip.label}
                label={chip.label}
                count={counts?.[chip.status] ?? 0}
                active={status === chip.status}
                onClick={() => changeFilters({ status: chip.status })}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput className="w-52" placeholder="Search requests…" value={searchText} onValueChange={changeSearch} />
            <RequestFilters filters={filters} requesters={requests.data?.requesters ?? []} onApply={changeFilters} />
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
        <div className="flex flex-1 flex-col">
          {requests.isPending ? (
            <div className="p-5">
              <LoadingState label="Loading requests…" />
            </div>
          ) : requests.isError ? (
            <div className="p-5">
              <ApiError error={requests.error} retry={() => void requests.refetch()} />
            </div>
          ) : items.length === 0 ? (
            <EmptyState icon={PaletteIcon} title="No prototype requests" description="Create a request or change the filters." />
          ) : (
            items.map((request) => (
              <PrototypeRequestRow
                key={request.id}
                request={request}
                active={request.id === selected?.id}
                onSelect={() => changeFilters({ page: filters.page, selected: request.id })}
                onOpen={() => void navigate({ to: "/color-bank/$requestId", params: { requestId: request.id }, search: linkFilters })}
              />
            ))
          )}
        </div>
        {/* Always at the bottom of the list area, however many requests there are. */}
        {requests.data && (
          <div className="sticky bottom-0 z-10 border-t bg-background px-5">
            <ResultsPagination
              page={filters.page ?? 1}
              total={requests.data.pagination.total}
              pageSize={PAGE_SIZE}
              onPageChange={(page) => changeFilters({ page })}
              disabled={requests.isFetching}
            />
          </div>
        )}
        <div className="border-t xl:hidden">{summary}</div>
      </div>
      <NewPrototypeRequestDialog
        open={isCreating}
        initialHex={filters.newHex}
        onOpenChange={(open) => {
          setIsCreating(open);
          // Otherwise a reload would open the dialog again.
          if (!open && filters.newHex) void navigate({ search: (current) => ({ ...current, newHex: undefined }), replace: true });
        }}
        // Without the filters, so the new request is in the list when the user goes back.
        onCreated={(id) => void navigate({ to: "/color-bank/$requestId", params: { requestId: id }, search: { scope: filters.scope } })}
      />
    </PageShell>
  );
}
