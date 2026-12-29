import { createFileRoute } from "@tanstack/react-router";
import { validateReportSearch } from "@/features/report/hooks/report-list";
import { ReportPage } from "@/features/report/components/report-page";
export const Route = createFileRoute("/_authenticated/report/")({
  head: () => ({
    meta: [{ title: "Report" }],
  }),
  validateSearch: validateReportSearch,
  component: ReportPage,
});
