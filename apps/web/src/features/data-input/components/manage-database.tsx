import type { ShadeSort } from "@color-bank-hub/contracts/shade";
import { useState } from "react";
import { useShadeFilterOptions, useShades } from "@/api/shades/shade-queries";
import { ApiError, ResultsPagination } from "@/components/shared/request-feedback";
import { LoadingState, PageToolbar, SearchInput } from "@/components/shared/workspace-components";
import { Button } from "@/components/ui/button";
import { EditShadeDialog } from "./edit-shade-dialog";
import { type ManageFilterKey, type ManageFilters, ManageTable } from "./manage-table";

const PAGE_SIZE = 25;
const noFilters: ManageFilters = { brandNames: [], productNames: [], undertones: [], seasons: [] };

/** Browse the shades of one sub-category (or all) and edit them. The caller remounts it for another sub-category. */
export function ManageDatabase({ itemId }: { itemId?: number }) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(noFilters);
  const [sort, setSort] = useState<ShadeSort>("name");
  const [direction, setDirection] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [editingId, setEditingId] = useState<string | null>(null);

  const filterOptions = useShadeFilterOptions();
  const shades = useShades({
    page,
    pageSize: PAGE_SIZE,
    search: search.trim() || undefined,
    productFormatItemId: itemId,
    brandNames: filters.brandNames.join(",") || undefined,
    productNames: filters.productNames.join(",") || undefined,
    undertones: filters.undertones.join(",") || undefined,
    seasons: filters.seasons.join(",") || undefined,
    sort,
    direction,
  });
  const isFiltered = search !== "" || Object.values(filters).some((values) => values.length > 0);

  // Another search, filter or order starts on page 1.
  function changeSearch(text: string) {
    setSearch(text);
    setPage(1);
  }

  function toggleFilter(key: ManageFilterKey, value: string, checked: boolean) {
    setFilters((current) => ({ ...current, [key]: checked ? [...current[key], value] : current[key].filter((other) => other !== value) }));
    setPage(1);
  }

  function resetFilters() {
    setSearch("");
    setFilters(noFilters);
    setPage(1);
  }

  function sortBy(column: ShadeSort) {
    setDirection(sort === column && direction === "asc" ? "desc" : "asc");
    setSort(column);
    setPage(1);
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageToolbar title="Manage Database" description="Browse and edit the shades in the database.">
        <SearchInput className="w-72" value={search} onValueChange={changeSearch} />
        <Button variant="outline" disabled={!isFiltered} onClick={resetFilters}>
          Reset filters
        </Button>
      </PageToolbar>
      <div className="flex-1">
        {shades.isPending ? (
          <div className="p-5">
            <LoadingState label="Loading shades…" />
          </div>
        ) : shades.isError ? (
          <div className="p-5">
            <ApiError error={shades.error} retry={() => void shades.refetch()} />
          </div>
        ) : (
          <ManageTable
            shades={shades.data.items}
            showFormat={!itemId}
            sort={sort}
            direction={direction}
            onSort={sortBy}
            filters={filters}
            filterOptions={filterOptions.data}
            onFilterToggle={toggleFilter}
            onEdit={(shade) => setEditingId(shade.id)}
          />
        )}
      </div>
      {shades.data && (
        <div className="sticky bottom-0 z-10 border-t bg-background px-5">
          <ResultsPagination
            page={page}
            total={shades.data.pagination.total}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            disabled={shades.isFetching}
          />
        </div>
      )}
      {editingId && <EditShadeDialog shadeId={editingId} onClose={() => setEditingId(null)} />}
    </div>
  );
}
