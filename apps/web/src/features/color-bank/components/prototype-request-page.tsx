import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { PageShell } from "@/components/layout/page-shell";
import { ApiError } from "@/components/shared/request-feedback";
import { LoadingState } from "@/components/shared/workspace-components";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { useRequest } from "../hooks/prototype-queries";
import type { ListSearch } from "../hooks/request-list";
import { PrototypeRequestDetail } from "./prototype-request-detail";
import { RequestFacts } from "./request-facts";
import { requestName } from "./request-labels";
import { RequestSidebar } from "./request-sidebar";

export function PrototypeRequestPage() {
  const { requestId } = useParams({ from: "/_authenticated/color-bank/$requestId" });
  const filters = useSearch({ from: "/_authenticated/color-bank/$requestId" });
  const navigate = useNavigate();
  const request = useRequest(requestId);

  const openList = (patch: ListSearch) =>
    void navigate({ to: "/color-bank", search: { ...filters, page: undefined, selected: undefined, ...patch } });

  return (
    <PageShell
      section="Color Bank"
      sidebar={<RequestSidebar filters={filters} onChange={openList} />}
      detailPanel={request.data ? <RequestFacts request={request.data} /> : <div />}
    >
      <div className="flex h-12 items-center border-b px-5">
        <Breadcrumb>
          <BreadcrumbList className="text-sm">
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link to="/color-bank" search={{ ...filters, selected: requestId }} />}>Requests</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="font-medium">{request.data ? requestName(request.data) : "Request"}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      {request.isPending ? (
        <div className="p-5">
          <LoadingState label="Loading request…" />
        </div>
      ) : request.isError ? (
        <div className="p-5">
          <ApiError error={request.error} retry={() => void request.refetch()} />
        </div>
      ) : (
        <>
          {/* The key resets the forms when another request or status is shown. */}
          <PrototypeRequestDetail key={`${request.data.id}:${request.data.status}`} request={request.data} />
          <div className="xl:hidden">
            <RequestFacts request={request.data} />
          </div>
        </>
      )}
    </PageShell>
  );
}
