import type { Shade, ShadeFilterOptions, ShadeSort } from "@color-bank-hub/contracts/shade";
import { TableColumnHeader } from "@/components/shared/table-column-header";
import { ShadeSwatch, StatusBadge } from "@/components/shared/workspace-components";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";

/** Columns with a filter, by their query parameter. */
export type ManageFilterKey = "brandNames" | "productNames" | "undertones" | "seasons";
export type ManageFilters = Record<ManageFilterKey, string[]>;

interface Props {
  shades: Shade[];
  /** Hidden when one sub-category is picked: every row would say the same. */
  showFormat: boolean;
  sort: ShadeSort;
  direction: "asc" | "desc";
  onSort: (column: ShadeSort) => void;
  filters: ManageFilters;
  filterOptions?: ShadeFilterOptions;
  onFilterToggle: (key: ManageFilterKey, value: string, checked: boolean) => void;
  onEdit: (shade: Shade) => void;
}

export function ManageTable({ shades, showFormat, sort, direction, onSort, filters, filterOptions, onFilterToggle, onEdit }: Props) {
  const sortBy = (column: ShadeSort) => ({ sortDirection: sort === column ? direction : false, onSort: () => onSort(column) }) as const;
  const filterBy = (label: string, key: ManageFilterKey) => ({
    label,
    options: filterOptions?.[key] ?? [],
    selected: filters[key],
    onToggle: (value: string, checked: boolean) => onFilterToggle(key, value, checked),
  });

  return (
    <div className="border-b bg-card">
      <Table className="[&_td:first-child]:pl-5 [&_th:first-child]:pl-5">
        <TableHeader>
          <TableRow>
            <TableColumnHeader label="Brand" {...sortBy("brand")} filter={filterBy("Brand", "brandNames")} />
            <TableColumnHeader label="Product name" {...sortBy("product")} filter={filterBy("Product name", "productNames")} />
            {showFormat && <TableColumnHeader label="Format" {...sortBy("format")} />}
            <TableColumnHeader label="Shade name" {...sortBy("name")} />
            <TableColumnHeader label="SKU" {...sortBy("sku")} />
            <TableColumnHeader label="HEX" />
            <TableColumnHeader label="Undertone" {...sortBy("undertone")} filter={filterBy("Undertone", "undertones")} />
            <TableColumnHeader label="Season" {...sortBy("season")} filter={filterBy("Season", "seasons")} />
            <TableColumnHeader label="Action" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {shades.map((shade) => (
            <TableRow key={shade.id}>
              <TableCell>{shade.brand.name}</TableCell>
              <TableCell>{shade.product.name}</TableCell>
              {showFormat && <TableCell>{shade.formatItem.name}</TableCell>}
              <TableCell>
                <span className="flex items-center gap-2">
                  <ShadeSwatch hex={shade.hex} />
                  {shade.name}
                </span>
              </TableCell>
              <TableCell>{shade.sku ?? "—"}</TableCell>
              <TableCell>
                <code>{shade.hex}</code>
              </TableCell>
              <TableCell>{shade.undertone ? <StatusBadge status={shade.undertone} /> : "—"}</TableCell>
              <TableCell>{shade.season ? <StatusBadge status={shade.season} /> : "—"}</TableCell>
              <TableCell>
                <Button size="xs" variant="outline" aria-label={`Edit ${shade.name}`} onClick={() => onEdit(shade)}>
                  Edit
                </Button>
              </TableCell>
            </TableRow>
          ))}
          {/* In the table, not instead of it: the column filters stay reachable. */}
          {shades.length === 0 && (
            <TableRow>
              <TableCell colSpan={showFormat ? 9 : 8} className="h-32 text-center text-muted-foreground">
                No shades match.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
