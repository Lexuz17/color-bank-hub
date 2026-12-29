import { createFileRoute } from "@tanstack/react-router";
import { assertCan } from "@/features/auth/rbac";
import { validateDataInputSearch } from "@/features/data-input/hooks/data-input-search";
import { DataInputPage } from "@/features/data-input/components/data-input-page";
export const Route = createFileRoute("/_authenticated/data-input")({
  head: () => ({
    meta: [{ title: "Data Input" }],
  }),
  beforeLoad: ({ context }) => assertCan(context.session.user, "catalog:write"),
  validateSearch: validateDataInputSearch,
  component: DataInputPage,
});
