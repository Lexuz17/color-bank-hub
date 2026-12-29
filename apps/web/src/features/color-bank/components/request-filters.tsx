import type { Priority } from "@color-bank-hub/contracts/common";
import type { PrototypeList, PrototypeType } from "@color-bank-hub/contracts/prototype";
import { SlidersHorizontalIcon } from "lucide-react";
import { useState } from "react";
import { SearchSelect } from "@/components/shared/search-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { countFilters, type ListSearch } from "../hooks/request-list";
import { priorityLabels, typeLabels } from "./request-labels";

type Values = Pick<ListSearch, "type" | "priority" | "requesterId" | "requestedFrom" | "requestedTo">;

const noValues: Values = { type: undefined, priority: undefined, requesterId: undefined, requestedFrom: undefined, requestedTo: undefined };

/** The value of the "Any" option in the dropdowns: SearchSelect cannot have an empty value. */
const ANY = "any";

interface Props {
  filters: Values;
  /** Empty when the user only sees their own requests. The "Requested by" field is then hidden. */
  requesters: PrototypeList["requesters"];
  onApply: (values: Values) => void;
}

/** The chosen filters only change the list after the user clicks Apply. */
export function RequestFilters({ filters, requesters, onApply }: Props) {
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
        <PopoverTitle>Filter requests</PopoverTitle>
        {/* Created again each time the popover opens, so the fields always start with the filters that are active now. */}
        <FilterFields initial={filters} requesters={requesters} onApply={apply} />
      </PopoverContent>
    </Popover>
  );
}

function FilterFields({ initial, requesters, onApply }: { initial: Values; requesters: Props["requesters"]; onApply: Props["onApply"] }) {
  const [values, setValues] = useState<Values>({
    type: initial.type,
    priority: initial.priority,
    requesterId: initial.requesterId,
    requestedFrom: initial.requestedFrom,
    requestedTo: initial.requestedTo,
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
        <label htmlFor="filter-type">Type</label>
        <SearchSelect
          id="filter-type"
          value={values.type ?? ANY}
          onChange={(value) => change({ type: value === ANY ? undefined : (value as PrototypeType) })}
          options={[[ANY, "Any type"], ...Object.entries(typeLabels)]}
          placeholder="Any type"
        />
      </div>
      <div className="grid gap-1.5 font-medium">
        <label htmlFor="filter-priority">Priority</label>
        <SearchSelect
          id="filter-priority"
          value={values.priority ?? ANY}
          onChange={(value) => change({ priority: value === ANY ? undefined : (value as Priority) })}
          options={[[ANY, "Any priority"], ...Object.entries(priorityLabels)]}
          placeholder="Any priority"
        />
      </div>
      {requesters.length > 0 && (
        <div className="grid gap-1.5 font-medium">
          <label htmlFor="filter-requested-by">Requested by</label>
          <SearchSelect
            id="filter-requested-by"
            value={values.requesterId ?? ANY}
            onChange={(value) => change({ requesterId: value === ANY ? undefined : value })}
            options={[[ANY, "Anyone"], ...requesters.map((person): [string, string] => [person.id, person.name])]}
            placeholder="Anyone"
          />
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="grid gap-1.5 font-medium">
          Requested from
          <Input
            type="date"
            max={values.requestedTo}
            value={values.requestedFrom ?? ""}
            onChange={(event) => change({ requestedFrom: event.target.value || undefined })}
          />
        </label>
        <label className="grid gap-1.5 font-medium">
          Requested to
          <Input
            type="date"
            min={values.requestedFrom}
            value={values.requestedTo ?? ""}
            onChange={(event) => change({ requestedTo: event.target.value || undefined })}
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
