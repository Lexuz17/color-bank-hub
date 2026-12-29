import { createFileRoute } from "@tanstack/react-router";
import { ColorBankPage } from "@/features/color-bank/components/color-bank-page";
import { validateListSearch } from "@/features/color-bank/hooks/request-list";

export const Route = createFileRoute("/_authenticated/color-bank/")({
  head: () => ({
    meta: [{ title: "Color Bank" }],
  }),
  validateSearch: validateListSearch,
  component: ColorBankPage,
});
