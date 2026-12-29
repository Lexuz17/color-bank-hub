import { roleLabels } from "@color-bank-hub/contracts/rbac";
import type { UserStatus } from "@color-bank-hub/contracts/user";
import { UsersIcon } from "lucide-react";
import { useState } from "react";
import { PageShell } from "@/components/layout/page-shell";
import { FilterChip } from "@/components/shared/filter-chip";
import { ApiError, ResultsPagination } from "@/components/shared/request-feedback";
import { EmptyState, LoadingState, PageToolbar, SearchInput } from "@/components/shared/workspace-components";
import { useUsers } from "../hooks/use-users";
import { matchesFilters, sortUsers, type UserFilters, type UserSort } from "./user-list";
import { UserSidebar } from "./user-sidebar";
import { UserTable } from "./user-table";

const PAGE_SIZE = 25;
const noFilters: UserFilters = { search: "" };

const chips: { status: UserStatus | undefined; label: string }[] = [
  { status: undefined, label: "All" },
  { status: "pending", label: "Pending approval" },
  { status: "active", label: "Active" },
  { status: "disabled", label: "Disabled" },
];

function titleOf(role: UserFilters["role"]) {
  if (!role) return "All users";
  return role === "none" ? "Users without a role" : `${roleLabels[role]} users`;
}

export function UserManagementPage() {
  const users = useUsers();
  const [filters, setFilters] = useState(noFilters);
  const [sort, setSort] = useState<UserSort | null>(null);
  const [pickedPage, setPage] = useState(1);

  const all = users.data ?? [];
  const found = sortUsers(
    all.filter((user) => matchesFilters(user, filters)),
    sort,
  );
  // The last page can disappear, e.g. when its only pending account is approved.
  const page = Math.min(pickedPage, Math.max(1, Math.ceil(found.length / PAGE_SIZE)));
  const countOf = (patch: Partial<UserFilters>) => all.filter((user) => matchesFilters(user, { ...filters, ...patch })).length;
  const pendingCount = all.filter((user) => user.status === "pending").length;
  const isFiltered = !!(filters.role || filters.status || filters.search);

  const changeFilters = (patch: Partial<UserFilters>) => {
    setFilters({ ...filters, ...patch });
    setPage(1);
  };

  return (
    <PageShell
      section="User Management"
      sidebar={<UserSidebar role={filters.role} countOf={(role) => countOf({ role })} onChange={(role) => changeFilters({ role })} />}
    >
      <div className="flex min-h-full flex-col">
        <PageToolbar
          title={titleOf(filters.role)}
          description={pendingCount ? `${pendingCount} waiting for approval` : "Accounts that have signed in to Color Bank"}
        />
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {chips.map(({ status, label }) => (
              <FilterChip
                key={label}
                label={label}
                count={countOf({ status })}
                active={filters.status === status}
                onClick={() => changeFilters({ status })}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              className="w-60"
              placeholder="Search name or email…"
              value={filters.search}
              onValueChange={(search) => changeFilters({ search })}
            />
            {isFiltered && (
              <button
                type="button"
                className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                onClick={() => changeFilters({ role: undefined, status: undefined, search: "" })}
              >
                Reset
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-1 flex-col">
          {users.isPending ? (
            <div className="p-5">
              <LoadingState label="Loading users…" />
            </div>
          ) : users.isError ? (
            <div className="p-5">
              <ApiError error={users.error} retry={() => void users.refetch()} />
            </div>
          ) : found.length === 0 ? (
            <EmptyState icon={UsersIcon} title="No users found" description="Change the filters to see other accounts." />
          ) : (
            <UserTable users={found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)} sort={sort} onSort={setSort} />
          )}
        </div>
        {/* Always at the bottom of the list area, however many users there are. */}
        {users.data && (
          <div className="sticky bottom-0 z-10 border-t bg-background px-5">
            <ResultsPagination page={page} total={found.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
          </div>
        )}
      </div>
    </PageShell>
  );
}
