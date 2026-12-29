import type { Priority } from "@color-bank-hub/contracts/common";
import type { PrototypeRequest, PrototypeStatus, PrototypeType } from "@color-bank-hub/contracts/prototype";
import { type Role, roleLabels } from "@color-bank-hub/contracts/rbac";

/** The client's brief calls the completed status "Result uploaded". */
export const statusLabels = {
  pending: "Pending",
  approved: "Approved",
  formulating: "Formulating",
  completed: "Result uploaded",
  declined: "Declined",
} as const satisfies Record<PrototypeStatus, string>;

export const typeLabels: Record<PrototypeType, string> = { gap_filling: "Gap filling", benchmark_matching: "Benchmark matching" };

export const priorityLabels: Record<Priority, string> = { high: "High", medium: "Medium", low: "Low" };

/** A request only gets its name (e.g. Red_TG001) when an admin approves it, so before that its status is shown instead. */
export function requestName(request: PrototypeRequest) {
  if (request.autoName) return request.autoName;
  return request.status === "declined" ? "Declined request" : "Awaiting approval";
}

/** The product this color is made for, e.g. "Emina - Jelly Stain". */
export function targetName(request: PrototypeRequest) {
  return [request.brandNameNew, request.productNameNew].filter(Boolean).join(" - ");
}

/** The competitor shade this color should match, e.g. "2aN - Glaze Bouncing Tint - 03 Lazy". */
export function benchmarkName(benchmark: { brand: string; product: string; name: string }) {
  return `${benchmark.brand} - ${benchmark.product} - ${benchmark.name}`;
}

/** e.g. "Dev Admin (Admin)". */
export function personName({ name, role }: { name: string; role: Role | null }) {
  return role ? `${name} (${roleLabels[role]})` : name;
}
