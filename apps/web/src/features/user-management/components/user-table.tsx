import type { UserAccount, UserStatus } from "@color-bank-hub/contracts/user";
import { TableColumnHeader } from "@/components/shared/table-column-header";
import { StatusBadge } from "@/components/shared/workspace-components";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { useSession } from "@/features/auth/hooks/use-session";
import { formatDateTime } from "@/lib/date";
import { ApproveButton, RoleCell } from "./user-actions";
import type { UserSort } from "./user-list";

const statusLabels = {
  pending: "Pending Approval",
  active: "Active",
  disabled: "Disabled",
} as const satisfies Record<UserStatus, string>;

const initials = (name: string) =>
  name
    .split(" ")
    .map((word) => word[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

interface Props {
  users: UserAccount[];
  sort: UserSort | null;
  onSort: (sort: UserSort) => void;
}

export function UserTable({ users, sort, onSort }: Props) {
  const selfId = useSession().data?.user.id;

  const sortBy = (column: UserSort["column"]) => {
    const direction = sort?.column === column ? sort.direction : false;
    return { sortDirection: direction, onSort: () => onSort({ column, direction: direction === "asc" ? "desc" : "asc" }) } as const;
  };

  return (
    <div className="border-b bg-card">
      <Table className="[&_td:first-child]:pl-5 [&_th:first-child]:pl-5">
        <TableHeader>
          <TableRow>
            <TableColumnHeader label="User" {...sortBy("name")} />
            <TableColumnHeader label="Email" {...sortBy("email")} />
            <TableColumnHeader label="Role" {...sortBy("role")} />
            <TableColumnHeader label="Status" {...sortBy("status")} />
            <TableColumnHeader label="Last login" {...sortBy("lastLoginAt")} />
            <TableColumnHeader label="Action" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell>
                <span className="flex items-center gap-2">
                  <Avatar size="sm">
                    <AvatarFallback>{initials(user.name)}</AvatarFallback>
                  </Avatar>
                  {user.name}
                  {user.id === selfId && <Badge variant="outline">You</Badge>}
                </span>
              </TableCell>
              <TableCell>{user.email}</TableCell>
              <TableCell>
                <RoleCell user={user} isSelf={user.id === selfId} />
              </TableCell>
              <TableCell>
                <StatusBadge status={statusLabels[user.status]} />
              </TableCell>
              <TableCell>{user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "Never"}</TableCell>
              <TableCell>{user.status === "pending" && user.id !== selfId ? <ApproveButton user={user} /> : "—"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
