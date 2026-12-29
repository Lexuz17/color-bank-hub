import { useProductFormats } from "@/api/product-formats/product-format-queries";
import { ApiError } from "@/components/shared/request-feedback";
import { SidebarRow, SidebarSection } from "@/components/shared/sidebar-nav";
import { LoadingState } from "@/components/shared/workspace-components";
import { useCan } from "@/features/auth/hooks/use-can";
import { type ListSearch, useRequestList } from "../hooks/request-list";

const formatGroups = [
  { title: "LIP PRODUCT FORMATS", formats: ["Lip Cream", "Lip Tint", "Lip Stick", "Lip Oil"] },
  { title: "BLUSH FORMATS", formats: ["Blush"] },
  { title: "EYESHADOW FORMATS", formats: ["Eyeshadow"] },
];

interface Props {
  filters: ListSearch;
  onChange: (patch: ListSearch) => void;
}

/** Whose requests, then which format. Used by the list and by the request page, where a click opens the list. */
export function RequestSidebar({ filters, onChange }: Props) {
  const canProcess = useCan("prototype:process");
  const formats = useProductFormats();
  const requests = useRequestList(filters);
  const isMine = !canProcess || filters.scope === "mine";

  const countOf = (itemId: number) => requests.data?.formatCounts.find((row) => row.productFormatItemId === itemId)?.count ?? 0;
  const known = formatGroups.flatMap((group) => group.formats);
  const groups = [
    ...formatGroups.map((group) => ({ title: group.title, formats: formats.data?.filter((format) => group.formats.includes(format.name)) ?? [] })),
    { title: "OTHER FORMATS", formats: formats.data?.filter((format) => !known.includes(format.name)) ?? [] },
  ].filter((group) => group.formats.length > 0);

  return (
    <nav aria-label="Requests and product formats" className="h-full overflow-y-auto bg-card text-[11px]">
      <SidebarSection title="REQUESTS">
        {canProcess && <SidebarRow label="All requests" active={!isMine} onClick={() => onChange({ scope: undefined })} />}
        <SidebarRow label="My requests" active={isMine} onClick={() => onChange({ scope: "mine", requesterId: undefined })} />
      </SidebarSection>
      <SidebarSection title="PRODUCT FORMATS">
        <SidebarRow label="All formats" active={!filters.itemId} onClick={() => onChange({ itemId: undefined })} />
      </SidebarSection>
      {formats.isPending && (
        <div className="p-3">
          <LoadingState label="Loading formats…" />
        </div>
      )}
      {formats.isError && (
        <div className="p-2">
          <ApiError error={formats.error} retry={() => void formats.refetch()} />
        </div>
      )}
      {groups.map((group) => (
        <SidebarSection key={group.title} title={group.title}>
          {group.formats.map((format) => (
            <div key={format.id}>
              <p className="px-4 pt-2 pb-1 font-medium">{format.name}</p>
              {format.items.map((item) => (
                <SidebarRow
                  key={item.id}
                  label={item.name}
                  count={countOf(item.id)}
                  active={filters.itemId === item.id}
                  onClick={() => onChange({ itemId: item.id })}
                />
              ))}
            </div>
          ))}
        </SidebarSection>
      ))}
    </nav>
  );
}
