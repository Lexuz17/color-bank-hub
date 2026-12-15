import { ArrowDown, ArrowUp, Filter } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { TableHead } from "@/components/ui/table";

export interface ColumnHeaderFilter {
  label: string;
  options: string[];
  selected: string[];
  onToggle: (value: string, checked: boolean) => void;
}

export function TableColumnHeader({
  label,
  sortDirection,
  onSort,
  filter,
  ...headProps
}: React.ComponentProps<typeof TableHead> & {
  label: React.ReactNode;
  sortDirection?: false | "asc" | "desc";
  onSort?: () => void;
  filter?: ColumnHeaderFilter;
}) {
  const sortable = !!onSort;
  return (
    <TableHead
      {...headProps}
      aria-sort={sortable ? (sortDirection === "asc" ? "ascending" : sortDirection === "desc" ? "descending" : "none") : undefined}
    >
      <div className="flex items-center gap-2">
        {sortable ? (
          <button type="button" className="flex cursor-pointer items-center gap-1 whitespace-nowrap hover:text-foreground" onClick={onSort}>
            {label}
            {sortDirection === "asc" ? <ArrowUp className="size-3" /> : sortDirection === "desc" ? <ArrowDown className="size-3" /> : null}
          </button>
        ) : (
          <span>{label}</span>
        )}
        {filter && (
          <Popover>
            <PopoverTrigger
              render={
                <button
                  type="button"
                  aria-label={`Open ${filter.label} filter`}
                  className={`cursor-pointer rounded p-0.5 hover:bg-muted ${filter.selected.length ? "text-primary" : "text-muted-foreground"}`}
                />
              }
            >
              <Filter className="size-3" />
            </PopoverTrigger>
            <PopoverContent align="start" className="w-64">
              <PopoverHeader>
                <PopoverTitle>Filter {filter.label}</PopoverTitle>
              </PopoverHeader>
              <div className="max-h-64 space-y-1 overflow-y-auto" role="group" aria-label={`${filter.label} options`}>
                {filter.options.length ? (
                  filter.options.map((option) => (
                    <label key={option} className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-xs hover:bg-muted">
                      <Checkbox
                        checked={filter.selected.includes(option)}
                        onCheckedChange={(checked) => filter.onToggle(option, !!checked)}
                        aria-label={optionLabel(option)}
                      />
                      <span>{optionLabel(option)}</span>
                    </label>
                  ))
                ) : (
                  <p className="px-2 py-1.5 text-xs text-muted-foreground">No options available.</p>
                )}
              </div>
            </PopoverContent>
          </Popover>
        )}
      </div>
    </TableHead>
  );
}

function optionLabel(value: string) {
  return value[0]?.toLocaleUpperCase() + value.slice(1);
}
