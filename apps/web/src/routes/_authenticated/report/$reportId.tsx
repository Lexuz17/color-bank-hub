import { createFileRoute } from "@tanstack/react-router";
import { validateReportSearch } from "@/features/report/hooks/report-list";
import { ReportDetailPage } from "@/features/report/components/report-detail-page";

export const Route = createFileRoute("/_authenticated/report/$reportId")({
  head: () => ({
    meta: [{ title: "Report" }],
  }),
  validateSearch: validateReportSearch,
  component: ReportDetailPage,
});
