import { type ReportResponse, reportIssueLabels } from "@color-bank-hub/contracts/report";
import { Link } from "@tanstack/react-router";
import { ShadeSwatch } from "@/components/shared/workspace-components";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/date";
import type { ReportSearch } from "../hooks/report-list";
import { ReportStatusBadge } from "./report-status-badge";

interface Props {
  report: ReportResponse;
  showReporter: boolean;
  filters: ReportSearch;
}

export function ReportCard({ report, showReporter, filters }: Props) {
  const { shade, product, brand } = report;
  return (
    <Link
      to="/report/$reportId"
      params={{ reportId: report.id }}
      search={filters}
      className="block space-y-2 rounded-lg bg-card p-5 text-xs shadow-sm outline-none transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-center justify-between gap-2">
        <strong className="truncate text-sm font-medium">
          {reportIssueLabels[report.issueType]}
          {brand && ` - ${brand.name}`}
        </strong>
        <div className="flex shrink-0 gap-1.5">
          <ReportStatusBadge status={report.status} />
          <Badge variant={report.priority === "high" ? "warning" : "neutral"} className="capitalize">
            {report.priority} priority
          </Badge>
        </div>
      </div>
      {product && (
        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          {shade && <ShadeSwatch hex={shade.hex} className="size-3.5" />}
          <span className="truncate">
            {product.name}
            {shade && ` • ${shade.name}`}
          </span>
        </p>
      )}
      <p className="line-clamp-2">{report.description}</p>
      <p className="truncate text-[11px] text-muted-foreground">
        Reported {formatDateTime(report.createdAt)}
        {showReporter && ` by ${report.reporter.name}`}
      </p>
    </Link>
  );
}
