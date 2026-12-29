import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";
import { ShadeSwatch } from "@/components/shared/workspace-components";
import { cn } from "@/lib/utils";

interface Props {
  id?: string;
  value: string | null;
  onChange: (value: string) => void;
  options: [value: string, label: string, color?: string][];
  placeholder: string;
  disabled?: boolean;
  className?: string;
}

// A select you can type into, so a long list does not have to be scrolled.
export function SearchSelect({ id, value, onChange, options, placeholder, disabled, className }: Props) {
  const labelOf = (option: string) => options.find(([key]) => key === option)?.[1] ?? "";
  const colorOf = (option: string) => options.find(([key]) => key === option)?.[2];

  return (
    <Combobox
      items={options.map(([key]) => key)}
      value={value}
      disabled={disabled}
      itemToStringLabel={labelOf}
      onValueChange={(next) => next && onChange(next)}
    >
      <ComboboxInput id={id} placeholder={placeholder} disabled={disabled} className={cn("h-7 w-full min-w-0 text-xs", className)} />
      <ComboboxContent>
        <ComboboxEmpty>No results</ComboboxEmpty>
        <ComboboxList>
          {(option: string) => (
            <ComboboxItem key={option} value={option} className="text-xs">
              {colorOf(option) && <ShadeSwatch hex={colorOf(option) ?? ""} className="size-3.5" />}
              {labelOf(option)}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
