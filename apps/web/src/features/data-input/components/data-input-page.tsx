import { useNavigate, useSearch } from "@tanstack/react-router";
import { PageShell } from "@/components/layout/page-shell";
import { PageToolbar } from "@/components/shared/workspace-components";
import { DataInputSidebar } from "./data-input-sidebar";
import { ManageDatabase } from "./manage-database";
import { ManualForm } from "./manual-form";
import { UploadPanel } from "./upload-panel";

export function DataInputPage() {
  const search = useSearch({ from: "/_authenticated/data-input" });
  const navigate = useNavigate({ from: "/data-input" });
  const method = search.method ?? "upload";

  return (
    <PageShell section="Data Input" sidebar={<DataInputSidebar search={search} onChange={(next) => void navigate({ search: next })} />}>
      {method === "upload" && (
        <>
          <PageToolbar title="File Upload" description="Upload the filled .xlsx template. Nothing is saved until every row is valid." />
          <div className="p-5">
            <UploadPanel />
          </div>
        </>
      )}
      {method === "manual" && (
        <>
          <PageToolbar title="Manual Entry" description="Enter one shade at a time. Only the HEX code is needed for all color fields." />
          <ManualForm />
        </>
      )}
      {/* The key starts another sub-category on page 1, without the filters of the last one. */}
      {method === "manage" && <ManageDatabase key={search.itemId ?? "all"} itemId={search.itemId} />}
    </PageShell>
  );
}
