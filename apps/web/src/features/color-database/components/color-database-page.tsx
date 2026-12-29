import { mappableSubCategoryPairs } from "@color-bank-hub/contracts/catalog";
import type { Shade, ShadeSort } from "@color-bank-hub/contracts/shade";
import { useNavigate } from "@tanstack/react-router";
import { Pipette } from "lucide-react";
import { useState } from "react";
import { useProductFormats } from "@/api/product-formats/product-format-queries";
import { useInfiniteShades, useShadeFilterOptions } from "@/api/shades/shade-queries";
import { PageShell } from "@/components/layout/page-shell";
import { ApiError } from "@/components/shared/request-feedback";
import { LoadingState, SearchInput } from "@/components/shared/workspace-components";
import { Button } from "@/components/ui/button";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { useLoadMoreOnScroll } from "../hooks/use-load-more-on-scroll";
import { CrossFormatDialog } from "@/components/shared/cross-format-dialog";
import { FindByColorDialog } from "./find-by-color-dialog";
import { FormatSidebar } from "./format-sidebar";
import { ShadeTable } from "./shade-table";
import { noShadeFilters, type ShadeFilterKey, type ShadeFilters } from "./shade-filter-types";

const PAGE_SIZE = 50;

export function ColorDatabasePage() {
  const navigate = useNavigate();
  const formats = useProductFormats();
  const filterOptions = useShadeFilterOptions();
  const [itemIds, setItemIds] = useState<number[]>([]);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<ShadeFilters>(noShadeFilters);
  const [sort, setSort] = useState<ShadeSort>("name");
  const [direction, setDirection] = useState<"asc" | "desc">("asc");
  const [selected, setSelected] = useState<Map<string, Shade>>(new Map());
  const [isFindingColor, setIsFindingColor] = useState(false);
  const [benchmarkDialog, setBenchmarkDialog] = useState<"warning" | "blocked" | null>(null);

  const shades = useInfiniteShades({
    pageSize: PAGE_SIZE,
    search: search || undefined,
    productFormatItemIds: itemIds.join(",") || undefined,
    ...Object.fromEntries(Object.entries(filters).map(([key, values]) => [key, values.length ? values.join(",") : undefined])),
    sort,
    direction,
  });

  const loadedShades = shades.data?.pages.flatMap((page) => page.items) ?? [];
  const total = shades.data?.pages[0]?.pagination.total ?? 0;

  const bottomMarkerRef = useLoadMoreOnScroll({
    hasMore: shades.hasNextPage,
    isLoading: shades.isFetchingNextPage,
    loadMore: () => void shades.fetchNextPage(),
    loadedCount: loadedShades.length,
  });

  const pickedItems =
    formats.data?.flatMap((format) => format.items.filter((item) => itemIds.includes(item.id)).map((item) => ({ ...item, format }))) ?? [];
  const onlyItem = pickedItems.length === 1 ? pickedItems[0] : undefined;
  const onlyFormat =
    pickedItems.length > 0 && pickedItems.every((item) => item.format.id === pickedItems[0]?.format.id) ? pickedItems[0]?.format : undefined;
  const partnerCode = onlyItem && mappableSubCategoryPairs.find((pair) => pair.includes(onlyItem.code))?.find((code) => code !== onlyItem.code);
  const partnerName = partnerCode && (formats.data?.flatMap((format) => format.items).find((item) => item.code === partnerCode)?.name ?? partnerCode);

  const selectedShades = [...selected.values()];
  const selectedFormats = new Map<number, { name: string; count: number }>();
  for (const shade of selectedShades) {
    const current = selectedFormats.get(shade.formatItem.id);
    selectedFormats.set(shade.formatItem.id, { name: shade.formatItem.name, count: (current?.count ?? 0) + 1 });
  }
  const selectionLabel = selectedFormats.size === 1 ? ([...selectedFormats.values()][0]?.name ?? "") : `${selectedFormats.size} formats`;

  function changeItems(next: number[]) {
    setItemIds(next);
    // Unticking a format drops its selected shades. "All formats" (empty) keeps the selection.
    if (next.length > 0) setSelected(new Map([...selected].filter(([, shade]) => next.includes(shade.formatItem.id))));
  }

  function toggleFilter(key: ShadeFilterKey, value: string, checked: boolean) {
    setFilters((current) => ({
      ...current,
      [key]: checked ? [...new Set([...current[key], value])] : current[key].filter((selectedValue) => selectedValue !== value),
    }));
  }

  const filtered = search !== "" || Object.values(filters).some((values) => values.length > 0);

  function resetFilters() {
    setSearch("");
    setFilters(noShadeFilters);
  }

  function sortBy(column: ShadeSort) {
    setDirection((current) => (sort === column && current === "asc" ? "desc" : "asc"));
    setSort(column);
  }

  function toggleShade(shade: Shade, checked: boolean) {
    const next = new Map(selected);
    if (checked) next.set(shade.id, shade);
    else next.delete(shade.id);
    setSelected(next);
  }

  function toggleAll(pageShades: Shade[], checked: boolean) {
    const next = new Map(selected);
    for (const shade of pageShades) {
      if (checked) next.set(shade.id, shade);
      else next.delete(shade.id);
    }
    setSelected(next);
  }

  function openShadeMapping() {
    try {
      sessionStorage.setItem("color_bank_preselected_shades", JSON.stringify(selectedShades));
    } catch {
      // sessionStorage unavailable: Shade Mapping opens empty
    }
    void navigate({ to: "/shade-mapping", search: { itemId: selectedShades[0]?.formatItem.id } });
  }

  function mapSelected() {
    const codes = [...new Set(selectedShades.map((shade) => shade.formatItem.code))];
    if (codes.length <= 1) openShadeMapping();
    else setBenchmarkDialog(mappableSubCategoryPairs.some((pair) => codes.every((code) => pair.includes(code))) ? "warning" : "blocked");
  }

  return (
    <PageShell
      section="Color Database"
      sidebar={
        <FormatSidebar
          itemIds={itemIds}
          onChange={changeItems}
          selectionCount={selected.size}
          selectionLabel={selectionLabel}
          onClear={() => setSelected(new Map())}
          onMap={mapSelected}
        />
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-card px-5 py-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Breadcrumb>
              <BreadcrumbList className="text-sm">
                {onlyItem ? (
                  <>
                    <BreadcrumbItem>
                      <BreadcrumbLink
                        render={<button type="button" className="cursor-pointer" />}
                        onClick={() => changeItems(onlyItem.format.items.map((item) => item.id))}
                      >
                        {onlyItem.format.name}
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      <BreadcrumbPage className="font-medium">{onlyItem.name}</BreadcrumbPage>
                    </BreadcrumbItem>
                  </>
                ) : onlyFormat ? (
                  <>
                    <BreadcrumbItem>{onlyFormat.name}</BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      <BreadcrumbPage className="font-medium">All {onlyFormat.name}</BreadcrumbPage>
                    </BreadcrumbItem>
                  </>
                ) : (
                  <BreadcrumbItem>
                    <BreadcrumbPage className="font-medium">
                      {pickedItems.length > 0 ? `${pickedItems.length} formats` : "Color Database"}
                    </BreadcrumbPage>
                  </BreadcrumbItem>
                )}
              </BreadcrumbList>
            </Breadcrumb>
            {onlyItem?.baseType && <span className="rounded-sm bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">{onlyItem.baseType}</span>}
          </div>
          <p className="min-h-4 text-[11px] leading-4 text-muted-foreground">
            {onlyItem && (partnerName ? `Maps with ${partnerName} after a cross-format warning` : `${onlyItem.name} maps by itself`)}
          </p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <SearchInput
            value={search}
            onValueChange={(value) => {
              setSearch(value);
            }}
            className="w-full sm:w-72"
          />

          <Button variant="outline" disabled={!filtered} onClick={resetFilters}>
            Reset filters
          </Button>
          <Button onClick={() => setIsFindingColor(true)}>
            <Pipette />
            Find by color
          </Button>
        </div>
      </div>

      <div>
        {shades.isPending ? (
          <div className="p-5">
            <LoadingState />
          </div>
        ) : shades.isError ? (
          <div className="p-5">
            <ApiError error={shades.error} retry={() => void shades.refetch()} />
          </div>
        ) : (
          <>
            <ShadeTable
              shades={loadedShades}
              selected={selected}
              showFormat={itemIds.length !== 1}
              sort={sort}
              direction={direction}
              filters={filters}
              filterOptions={filterOptions.data ?? noShadeFilters}
              onSort={sortBy}
              onFilterToggle={toggleFilter}
              onToggle={toggleShade}
              onToggleAll={toggleAll}
            />
            <div ref={bottomMarkerRef} className="px-5 py-4 text-center text-[11px] text-muted-foreground">
              {shades.isFetchingNextPage ? "Loading more…" : `${loadedShades.length} of ${total} shades`}
            </div>
          </>
        )}
      </div>

      {isFindingColor && (
        <FindByColorDialog
          initialItemId={onlyItem?.id}
          selected={selected}
          onToggle={toggleShade}
          onMap={() => {
            setIsFindingColor(false);
            mapSelected();
          }}
          onClose={() => setIsFindingColor(false)}
        />
      )}

      {benchmarkDialog && (
        <CrossFormatDialog
          mode={benchmarkDialog}
          formats={[...selectedFormats.values()].map((format) => ({ name: format.name, note: `${format.count} SKU selected` }))}
          continueLabel="I understand - generate anyway"
          onBack={() => setBenchmarkDialog(null)}
          onContinue={() => {
            setBenchmarkDialog(null);
            openShadeMapping();
          }}
        />
      )}
    </PageShell>
  );
}
