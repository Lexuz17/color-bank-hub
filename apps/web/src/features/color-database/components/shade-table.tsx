import type { Shade, ShadeSort } from "@color-bank-hub/contracts/shade";
import { useRef } from "react";
import { ShadeSwatch, StatusBadge } from "@/components/shared/workspace-components";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableColumnHeader } from "@/components/shared/table-column-header";
import { LinkedShades } from "@/components/shared/linked-shades";
import type { ShadeFilterKey, ShadeFilters } from "./shade-filter-types";

interface Props {
  shades: Shade[];
  selected: Map<string, Shade>;

  // Show the sub-category when rows of several formats are mixed.
  showFormat: boolean;
  sort: ShadeSort;
  direction: "asc" | "desc";
  onSort: (column: ShadeSort) => void;
  filters: ShadeFilters;
  filterOptions: ShadeFilters;
  onFilterToggle: (key: ShadeFilterKey, value: string, checked: boolean) => void;
  onToggle: (shade: Shade, checked: boolean) => void;
  onToggleAll: (shades: Shade[], checked: boolean) => void;
}

const seasonLabels = { spring: "Spring", summer: "Summer", autumn: "Autumn", winter: "Winter", neutral: "Neutral" } as const;
const toneLabels = { warm: "Warm", neutral: "Neutral", cool: "Cool" } as const;

const one = (value: number | null) => (value === null ? "—" : String(Number(value.toFixed(1))));

export function ShadeTable({
  shades,
  selected,
  showFormat,
  sort,
  direction,
  filters,
  filterOptions,
  onSort,
  onFilterToggle,
  onToggle,
  onToggleAll,
}: Props) {
  const lastPicked = useRef<number | null>(null);

  const sortBy = (column: ShadeSort) => ({ sortDirection: sort === column ? direction : false, onSort: () => onSort(column) }) as const;
  const filterBy = (label: string, key: ShadeFilterKey) => ({
    label,
    options: filterOptions[key],
    selected: filters[key],
    onToggle: (value: string, checked: boolean) => onFilterToggle(key, value, checked),
  });

  function pick(index: number, shade: Shade, event: Event) {
    const checked = !selected.has(shade.id);
    const from = lastPicked.current;
    if ((event as MouseEvent).shiftKey && from !== null && from < shades.length) {
      onToggleAll(shades.slice(Math.min(from, index), Math.max(from, index) + 1), checked);
    } else {
      onToggle(shade, checked);
    }
    lastPicked.current = index;
  }

  return (
    <div className="border-b bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10 px-3 text-center">
              <Checkbox
                checked={shades.length > 0 && shades.every((shade) => selected.has(shade.id))}
                onCheckedChange={(checked) => onToggleAll(shades, !!checked)}
                aria-label="Select all shades on this page"
              />
            </TableHead>
            <TableColumnHeader label="Brand" {...sortBy("brand")} filter={filterBy("Brand", "brandNames")} />
            <TableColumnHeader label="Product name" {...sortBy("product")} filter={filterBy("Product name", "productNames")} />
            {showFormat && <TableColumnHeader label="Format" {...sortBy("format")} filter={filterBy("Format", "formatNames")} />}
            <TableColumnHeader label="Shade name" {...sortBy("name")} />
            <TableColumnHeader label="Undertone" {...sortBy("undertone")} filter={filterBy("Undertone", "undertones")} />
            <TableColumnHeader label="Season" {...sortBy("season")} filter={filterBy("Season", "seasons")} />
            <TableColumnHeader label="Hue Munsell" {...sortBy("hueMunsell")} filter={filterBy("Hue Munsell", "hueMunsells")} />
            <TableColumnHeader label="Family" {...sortBy("colorFamily")} filter={filterBy("Family", "colorFamilies")} />
            <TableColumnHeader label="Value" {...sortBy("valueClass")} filter={filterBy("Value", "valueClasses")} />
            <TableColumnHeader label="Chroma" {...sortBy("chromaClass")} filter={filterBy("Chroma", "chromaClasses")} />
            <TableColumnHeader label="Flag" />
            <TableColumnHeader label="Hue" {...sortBy("hue")} />
            <TableColumnHeader label="Lightness" {...sortBy("lightness")} />
            <TableColumnHeader label="Benchmark for" />
            <TableColumnHeader label="Benchmarked to" />
            {/* L* is the same in LCh and Lab, so it shows once. */}
            <TableColumnHeader label="L" {...sortBy("lchL")} />
            <TableColumnHeader label="C" {...sortBy("lchC")} />
            <TableColumnHeader label="h" {...sortBy("lchH")} />
            <TableColumnHeader label="a" {...sortBy("labA")} />
            <TableColumnHeader label="b" {...sortBy("labB")} />
          </TableRow>
        </TableHeader>
        <TableBody>
          {shades.map((shade, index) => {
            const isSelected = selected.has(shade.id);
            const benchmarkedTo = shade.benchmarkedTo ?? [];
            const benchmarkFor = shade.benchmarkFor ?? [];
            return (
              <TableRow
                key={shade.id}
                aria-selected={isSelected}
                className={cn("cursor-pointer", isSelected && "bg-accent hover:bg-accent")}
                // Shift + click would select text; links, buttons and the checkbox keep their own click.
                onMouseDown={(event) => event.shiftKey && event.preventDefault()}
                onClick={(event) => {
                  if (!(event.target as HTMLElement).closest("a, button, [role=checkbox]")) pick(index, shade, event.nativeEvent);
                }}
              >
                <TableCell className="w-10 px-3 text-center">
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={(_, details) => pick(index, shade, details.event)}
                    aria-label={`Select ${shade.name}`}
                  />
                </TableCell>
                <TableCell>{shade.brand.name}</TableCell>
                <TableCell>{shade.product.name}</TableCell>
                {showFormat && <TableCell>{shade.formatItem.name}</TableCell>}
                <TableCell>
                  <span className="flex items-center gap-2">
                    <ShadeSwatch hex={shade.hex} />
                    {shade.name}
                  </span>
                </TableCell>
                <TableCell>{shade.undertone ? <StatusBadge status={toneLabels[shade.undertone]} /> : "—"}</TableCell>
                <TableCell>{shade.season ? <StatusBadge status={seasonLabels[shade.season]} /> : "—"}</TableCell>
                <TableCell>{shade.hueMunsell ?? "—"}</TableCell>
                <TableCell>{shade.colorFamily ?? "—"}</TableCell>
                <TableCell>{shade.valueClass ?? "—"}</TableCell>
                <TableCell>{shade.chromaClass ?? "—"}</TableCell>
                <TableCell>{benchmarkedTo.length + benchmarkFor.length > 0 && <Badge variant="warning">benchmarked</Badge>}</TableCell>
                <TableCell>{shade.hslH === null ? "—" : `${one(shade.hslH)}°`}</TableCell>
                <TableCell>{shade.hslL === null ? "—" : `${one(shade.hslL)}%`}</TableCell>
                <TableCell>
                  <LinkedShades shades={benchmarkFor} />
                </TableCell>
                <TableCell>
                  <LinkedShades shades={benchmarkedTo} />
                </TableCell>
                <TableCell>{one(shade.lchL)}</TableCell>
                <TableCell>{one(shade.lchC)}</TableCell>
                <TableCell>{one(shade.lchH)}</TableCell>
                <TableCell>{one(shade.labA)}</TableCell>
                <TableCell>{one(shade.labB)}</TableCell>
              </TableRow>
            );
          })}
          {shades.length === 0 && (
            <TableRow>
              <TableCell colSpan={showFormat ? 21 : 20} className="h-32 text-center text-muted-foreground">
                No shades match.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
