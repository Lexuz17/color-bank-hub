import { Autocomplete } from "@base-ui/react";
import { ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";

interface Props {
  id: string;
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  emptyText: string;
  placeholder?: string;
  invalid?: boolean;
}

export function SuggestInput({ id, value, onChange, suggestions, emptyText, placeholder, invalid }: Props) {
  return (
    <Autocomplete.Root items={suggestions} value={value} onValueChange={onChange} openOnInputClick>
      <ComboboxInput id={id} placeholder={placeholder} maxLength={255} aria-invalid={invalid} className="w-full font-normal" />
      <ComboboxContent>
        <ComboboxEmpty className="text-xs">{emptyText}</ComboboxEmpty>
        <ComboboxList>
          {(name: string) => (
            <ComboboxItem key={name} value={name} className="text-xs">
              {name}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Autocomplete.Root>
  );
}
