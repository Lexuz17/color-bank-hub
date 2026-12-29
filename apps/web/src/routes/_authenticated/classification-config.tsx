import { configListQuery } from "@color-bank-hub/contracts/color-classification";
import { createFileRoute } from "@tanstack/react-router";
import { assertCan } from "@/features/auth/rbac";
import { ClassificationConfigPage } from "@/features/classification-config/components/classification-config-page";
import { readParam } from "@/lib/search-params";

export const Route = createFileRoute("/_authenticated/classification-config")({
  head: () => ({
    meta: [{ title: "Classification Rules" }],
  }),
  beforeLoad: ({ context }) => assertCan(context.session.user, "classification:manage"),
  validateSearch: (params: Record<string, unknown>): { formatId?: number } => ({
    formatId: readParam(configListQuery.shape.productFormatId, params.formatId),
  }),
  component: ClassificationConfigPage,
});
