import { createFileRoute } from "@tanstack/react-router";
import { PrototypeRequestPage } from "@/features/color-bank/components/prototype-request-page";
import { validateListSearch } from "@/features/color-bank/hooks/request-list";

export const Route = createFileRoute("/_authenticated/color-bank/$requestId")({
  head: () => ({
    meta: [{ title: "Color Bank" }],
  }),
  // The filters of the list the user came from: the breadcrumb returns to them.
  validateSearch: validateListSearch,
  component: PrototypeRequestPage,
});
