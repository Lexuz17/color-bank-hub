import { CheckIcon } from "lucide-react";
import { useProductFormats } from "@/api/product-formats/product-format-queries";
import { ApiError } from "@/components/shared/request-feedback";
import { SidebarRow, SidebarSection } from "@/components/shared/sidebar-nav";
import { LoadingState } from "@/components/shared/workspace-components";
import type { DataInputSearch } from "../hooks/data-input-search";

const methods = [
  { id: "upload", label: "File Upload" },
  { id: "manual", label: "Manual Entry" },
  { id: "manage", label: "Manage Database" },
] as const;

const autoCalculated = [
  "RGB from HEX",
  "HSL + HSB",
  "CIE Lab + LCh",
  "Tone (Warm/Cool/Neutral)",
  "Season classification",
  "Color family",
  "Hue, value and chroma",
];

interface Props {
  search: DataInputSearch;
  onChange: (search: DataInputSearch) => void;
}

/** How to put data in. Manage Database also picks the sub-category to browse. */
export function DataInputSidebar({ search, onChange }: Props) {
  const method = search.method ?? "upload";

  return (
    <nav aria-label="Input method" className="h-full overflow-y-auto bg-card text-[11px]">
      <SidebarSection title="INPUT METHOD">
        {methods.map((item) => (
          <SidebarRow key={item.id} label={item.label} active={item.id === method} onClick={() => onChange({ method: item.id })} />
        ))}
      </SidebarSection>
      {method === "manage" ? (
        <FormatSections itemId={search.itemId} onPick={(itemId) => onChange({ method: "manage", itemId })} />
      ) : (
        <SidebarSection title="AUTO-CALCULATED">
          <ul className="grid gap-2 px-4 py-2">
            {autoCalculated.map((item) => (
              <li key={item} className="flex items-center gap-2 text-success-foreground">
                <CheckIcon className="size-3" />
                {item}
              </li>
            ))}
          </ul>
        </SidebarSection>
      )}
    </nav>
  );
}

function FormatSections({ itemId, onPick }: { itemId?: number; onPick: (itemId?: number) => void }) {
  const formats = useProductFormats();
  if (formats.isPending) {
    return (
      <div className="p-3">
        <LoadingState label="Loading formats…" />
      </div>
    );
  }
  if (formats.isError) {
    return (
      <div className="p-2">
        <ApiError error={formats.error} retry={() => void formats.refetch()} />
      </div>
    );
  }
  return (
    <SidebarSection title="PRODUCT FORMATS">
      <SidebarRow label="All formats" active={!itemId} onClick={() => onPick(undefined)} />
      {formats.data.map((format) => (
        <div key={format.id}>
          <p className="px-4 pt-2 pb-1 font-medium">{format.name}</p>
          {format.items.map((item) => (
            <SidebarRow key={item.id} label={item.name} count={item.count} active={itemId === item.id} onClick={() => onPick(item.id)} />
          ))}
        </div>
      ))}
    </SidebarSection>
  );
}
