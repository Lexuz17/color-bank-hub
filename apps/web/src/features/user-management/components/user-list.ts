import type { Role } from "@color-bank-hub/contracts/rbac";
import type { UserAccount, UserStatus } from "@color-bank-hub/contracts/user";

export interface UserFilters {
  role?: Role | "none";
  status?: UserStatus;
  search: string;
}

export function matchesFilters(user: UserAccount, { role, status, search }: UserFilters) {
  if (role && (user.role ?? "none") !== role) return false;
  if (status && user.status !== status) return false;
  const text = search.trim().toLowerCase();
  return user.name.toLowerCase().includes(text) || user.email.toLowerCase().includes(text);
}

export interface UserSort {
  column: "name" | "email" | "role" | "status" | "lastLoginAt";
  direction: "asc" | "desc";
}

/** Accounts waiting for approval come first until the user picks a column. */
export function sortUsers(users: UserAccount[], sort: UserSort | null) {
  if (!sort) return users.toSorted((a, b) => Number(b.status === "pending") - Number(a.status === "pending"));
  const sign = sort.direction === "asc" ? 1 : -1;
  // Timestamps are ISO strings, so they sort as text too.
  return users.toSorted((a, b) => sign * (a[sort.column] ?? "").localeCompare(b[sort.column] ?? ""));
}
