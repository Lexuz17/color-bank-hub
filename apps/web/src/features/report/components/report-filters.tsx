import type { Priority } from "@color-bank-hub/contracts/common";
import type { ReportListResponse } from "@color-bank-hub/contracts/report";
import { SlidersHorizontalIcon } from "lucide-react";
import { useState } from "react";
import { SearchSelect } from "@/components/shared/search-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { countFilters, type ReportSearch } from "../hooks/report-list";

type Values = Pick<ReportSearch, "priority" | "reporterId" | "reportedFrom" | "reportedTo">;

const noValues: Values = { priority: undefined, reporterId: undefined, reportedFrom: undefined, reportedTo: undefined };

/** The value of the "Any" option in the dropdowns: SearchSelect cannot have an empty value. */
const ANY = "any";

interface Props {
  filters: Values;
  /** Empty when the user only sees their own reports. The "Reported by" field is then hidden. */
  reporters: ReportListResponse["reporters"];
  onApply: (values: Values) => void;
}

/** The chosen filters only change the list after the user clicks Apply. */
export function ReportFilters({ filters, reporters, onApply }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const count = countFilters(filters);

  const apply = (values: Values) => {
    onApply(values);
    setIsOpen(false);
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger render={<Button variant="outline" size="sm" />}>
        <SlidersHorizontalIcon /> Filters
        {count > 0 && <span className="rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground">{count}</span>}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-4">
        <PopoverTitle>Filter reports</PopoverTitle>
        {/* Created again each time the popover opens, so the fields always start with the filters that are active now. */}
        <FilterFields initial={filters} reporters={reporters} onApply={apply} />
      </PopoverContent>
    </Popover>
  );
}

function FilterFields({ initial, reporters, onApply }: { initial: Values; reporters: Props["reporters"]; onApply: Props["onApply"] }) {
  const [values, setValues] = useState<Values>({
    priority: initial.priority,
    reporterId: initial.reporterId,
    reportedFrom: initial.reportedFrom,
    reportedTo: initial.reportedTo,
  });
  const change = (patch: Values) => setValues({ ...values, ...patch });

  return (
    <form
      className="grid gap-3 text-xs"
      onSubmit={(event) => {
        event.preventDefault();
        onApply(values);
      }}
    >
      <div className="grid gap-1.5 font-medium">
        <label htmlFor="filter-priority">Priority</label>
        <SearchSelect
          id="filter-priority"
          value={values.priority ?? ANY}
          onChange={(value) => change({ priority: value === ANY ? undefined : (value as Priority) })}
          options={[
            [ANY, "Any priority"],
            ["high", "High"],
            ["medium", "Medium"],
            ["low", "Low"],
          ]}
          placeholder="Any priority"
        />
      </div>
      {reporters.length > 0 && (
        <div className="grid gap-1.5 font-medium">
          <label htmlFor="filter-reported-by">Reported by</label>
          <SearchSelect
            id="filter-reported-by"
            value={values.reporterId ?? ANY}
            onChange={(value) => change({ reporterId: value === ANY ? undefined : value })}
            options={[[ANY, "Anyone"], ...reporters.map((person): [string, string] => [person.id, person.name])]}
            placeholder="Anyone"
          />
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="grid gap-1.5 font-medium">
          Reported from
          <Input
            type="date"
            max={values.reportedTo}
            value={values.reportedFrom ?? ""}
            onChange={(event) => change({ reportedFrom: event.target.value || undefined })}
          />
        </label>
        <label className="grid gap-1.5 font-medium">
          Reported to
          <Input
            type="date"
            min={values.reportedFrom}
            value={values.reportedTo ?? ""}
            onChange={(event) => change({ reportedTo: event.target.value || undefined })}
          />
        </label>
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="outline" size="sm" onClick={() => onApply(noValues)}>
          Clear
        </Button>
        <Button type="submit" size="sm">
          Apply
        </Button>
      </div>
    </form>
  );
}
