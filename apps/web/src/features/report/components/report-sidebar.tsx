import { reportIssueLabels, reportIssueType } from "@color-bank-hub/contracts/report";
import { SidebarRow, SidebarSection } from "@/components/shared/sidebar-nav";
import { useCan } from "@/features/auth/hooks/use-can";
import { type ReportSearch, useReportList } from "../hooks/report-list";

interface Props {
  filters: ReportSearch;
  onChange: (patch: ReportSearch) => void;
}

export function ReportSidebar({ filters, onChange }: Props) {
  const canSeeAll = useCan("report:resolve");
  const reports = useReportList(filters);
  const isMine = !canSeeAll || filters.scope === "mine";

  return (
    <nav aria-label="Reports" className="h-full overflow-y-auto bg-card text-[11px]">
      <SidebarSection title="REPORTS">
        {canSeeAll && <SidebarRow label="All reports" active={!isMine} onClick={() => onChange({ scope: undefined })} />}
        <SidebarRow label="My reports" active={isMine} onClick={() => onChange({ scope: "mine", reporterId: undefined })} />
      </SidebarSection>
      <SidebarSection title="ISSUE TYPE">
        <SidebarRow label="All types" active={!filters.issueType} onClick={() => onChange({ issueType: undefined })} />
        {reportIssueType.options.map((type) => (
          <SidebarRow
            key={type}
            label={reportIssueLabels[type]}
            count={reports.data?.issueCounts.find((row) => row.issueType === type)?.count ?? 0}
            active={filters.issueType === type}
            onClick={() => onChange({ issueType: type })}
          />
        ))}
      </SidebarSection>
    </nav>
  );
}
