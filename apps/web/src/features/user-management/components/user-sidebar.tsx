import { roleLabels, roles } from "@color-bank-hub/contracts/rbac";
import { SidebarRow, SidebarSection } from "@/components/shared/sidebar-nav";
import type { UserFilters } from "./user-list";

interface Props {
  role: UserFilters["role"];
  countOf: (role: UserFilters["role"]) => number;
  onChange: (role: UserFilters["role"]) => void;
}

export function UserSidebar({ role, countOf, onChange }: Props) {
  return (
    <nav aria-label="Roles" className="h-full overflow-y-auto bg-card text-[11px]">
      <SidebarSection title="ROLES">
        <SidebarRow label="All roles" count={countOf(undefined)} active={!role} onClick={() => onChange(undefined)} />
        {roles.map((entry) => (
          <SidebarRow key={entry} label={roleLabels[entry]} count={countOf(entry)} active={role === entry} onClick={() => onChange(entry)} />
        ))}
        <SidebarRow label="No role yet" count={countOf("none")} active={role === "none"} onClick={() => onChange("none")} />
      </SidebarSection>
    </nav>
  );
}
