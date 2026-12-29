import { reportIssueLabels } from "@color-bank-hub/contracts/report";
import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { FileTextIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useShade } from "@/api/shades/shade-queries";
import { PageShell } from "@/components/layout/page-shell";
import { ApiError } from "@/components/shared/request-feedback";
import { LoadingState } from "@/components/shared/workspace-components";
import { Badge } from "@/components/ui/badge";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { formatDateTime } from "@/lib/date";
import { useReport } from "../hooks/report-queries";
import type { ReportSearch } from "../hooks/report-list";
import { ReportActions } from "./report-actions";
import { ReportSidebar } from "./report-sidebar";
import { ReportStatusBadge } from "./report-status-badge";
import { ReportTimeline } from "./report-timeline";
import { ShadeDetails } from "./shade-details";

const imageTypes = ["jpg", "jpeg", "png", "webp"];

export function ReportDetailPage() {
  const { reportId } = useParams({ from: "/_authenticated/report/$reportId" });
  const filters = useSearch({ from: "/_authenticated/report/$reportId" });
  const navigate = useNavigate();
  const report = useReport(reportId);
  const shade = useShade(report.data?.shade?.id ?? null);

  const title = report.data ? `${reportIssueLabels[report.data.issueType]}${report.data.brand ? ` - ${report.data.brand.name}` : ""}` : "Report";

  const openList = (patch: ReportSearch) => void navigate({ to: "/report", search: { ...filters, page: undefined, ...patch } });

  return (
    <PageShell section="Report" sidebar={<ReportSidebar filters={filters} onChange={openList} />}>
      <div className="min-h-full bg-muted/30">
        <div className="flex h-12 items-center border-b bg-background px-5">
          <Breadcrumb>
            <BreadcrumbList className="text-sm">
              <BreadcrumbItem>
                <BreadcrumbLink render={<Link to="/report" search={filters} />}>Reports</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="font-medium">{title}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
        <div className="space-y-4 p-5">
          {report.isPending ? (
            <LoadingState label="Loading report…" />
          ) : report.isError ? (
            <ApiError error={report.error} retry={() => void report.refetch()} />
          ) : (
            <>
              <section className="space-y-4 rounded-lg bg-card p-5 shadow-sm">
                <header className="flex flex-wrap items-center gap-3">
                  <h1 className="min-w-0 flex-1 text-sm font-medium">{title}</h1>
                  <ReportStatusBadge status={report.data.status} />
                  <Badge variant={report.data.priority === "high" ? "warning" : "neutral"} className="capitalize">
                    {report.data.priority} priority
                  </Badge>
                </header>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-xs sm:grid-cols-4">
                  <Fact label="Reported by">{report.data.reporter.name}</Fact>
                  <Fact label="Date">{formatDateTime(report.data.createdAt)}</Fact>
                  {/* With a shade, Shade details already shows these. */}
                  {!report.data.shade && report.data.brand && <Fact label="Brand">{report.data.brand.name}</Fact>}
                  {!report.data.shade && report.data.product && <Fact label="Product">{report.data.product.name}</Fact>}
                </dl>
                <p className="max-w-3xl text-xs leading-relaxed whitespace-pre-wrap">{report.data.description}</p>
                {report.data.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-3">
                    {report.data.attachments.map((attachment, index) => {
                      const extension = attachment.key.split(".").pop() ?? "";
                      return (
                        <a key={attachment.key} href={attachment.url} target="_blank" rel="noreferrer">
                          {imageTypes.includes(extension) ? (
                            <img src={attachment.url} alt={`Attachment ${index + 1}`} className="h-28 rounded-md object-cover" />
                          ) : (
                            <span className="flex h-28 w-28 flex-col items-center justify-center gap-1 rounded-md bg-muted text-xs text-muted-foreground">
                              <FileTextIcon className="size-6" />
                              {extension.toUpperCase()}
                            </span>
                          )}
                        </a>
                      );
                    })}
                  </div>
                )}
                <ReportActions report={report.data} />
              </section>
              {/* Before the shade: a note from the reviewer matters more than the reference data. Without a change it would only repeat the date. */}
              {report.data.events.length > 0 && (
                <section className="rounded-lg bg-card p-5 shadow-sm">
                  <h2 className="mb-4 text-sm font-medium">Activity</h2>
                  <ReportTimeline report={report.data} />
                </section>
              )}
              {shade.isError && <ApiError error={shade.error} retry={() => void shade.refetch()} />}
              {shade.data && <ShadeDetails shade={shade.data} />}
            </>
          )}
        </div>
      </div>
    </PageShell>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}
