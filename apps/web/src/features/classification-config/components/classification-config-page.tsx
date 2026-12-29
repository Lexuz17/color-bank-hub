import { useNavigate, useSearch } from "@tanstack/react-router";
import { useProductFormats } from "@/api/product-formats/product-format-queries";
import { PageShell } from "@/components/layout/page-shell";
import { ApiError } from "@/components/shared/request-feedback";
import { SidebarRow, SidebarSection } from "@/components/shared/sidebar-nav";
import { LoadingState } from "@/components/shared/workspace-components";
import { useConfigVersions } from "../hooks/config-version-queries";
import { ConfigEditor } from "./config-editor";

export function ClassificationConfigPage() {
  const navigate = useNavigate({ from: "/classification-config" });
  const { formatId } = useSearch({ from: "/_authenticated/classification-config" });
  const formats = useProductFormats();
  // Opens on the first format, so the page is never empty.
  const format = formats.data?.find((entry) => entry.id === formatId) ?? formats.data?.[0];
  const versions = useConfigVersions(format?.id ?? null);
  const activeId = versions.data?.find((version) => version.isActive)?.id;

  const failed = formats.isError ? formats : versions.isError ? versions : null;

  return (
    <PageShell
      section="Classification Rules"
      sidebar={
        <nav aria-label="Product formats" className="h-full overflow-y-auto bg-card text-[11px]">
          <SidebarSection title="PRODUCT FORMATS">
            {formats.data?.map((entry) => (
              <SidebarRow
                key={entry.id}
                label={entry.name}
                active={entry.id === format?.id}
                onClick={() => void navigate({ search: { formatId: entry.id } })}
              />
            ))}
          </SidebarSection>
        </nav>
      }
    >
      {failed ? (
        <div className="p-5">
          <ApiError error={failed.error} retry={() => void failed.refetch()} />
        </div>
      ) : format && versions.data ? (
        <ConfigEditor
          key={`${format.id}-${activeId}`}
          productFormatId={format.id}
          formatName={format.name}
          items={format.items}
          versions={versions.data}
          otherFormats={formats.data?.filter((entry) => entry.id !== format.id) ?? []}
        />
      ) : (
        <div className="p-5">
          {formats.data?.length === 0 ? (
            <p className="text-xs text-muted-foreground">No product formats yet. Add a format in Data Input to get started.</p>
          ) : (
            <LoadingState label="Loading rules…" />
          )}
        </div>
      )}
    </PageShell>
  );
}
