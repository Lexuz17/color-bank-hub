import type { PrototypeRequest } from "@color-bank-hub/contracts/prototype";
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";
import { ShadeSwatch, StatusBadge } from "@/components/shared/workspace-components";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { useCan } from "@/features/auth/hooks/use-can";
import { formatDate } from "@/lib/date";
import { cn } from "@/lib/utils";
import type { ListSearch } from "../hooks/request-list";
import { RequestActions } from "./request-actions";
import { benchmarkName, personName, requestName, statusLabels, targetName, typeLabels } from "./request-labels";
import { RequestWorkflow } from "./request-workflow";
import { TargetLabelTags } from "./target-map";

interface Props {
  request: PrototypeRequest;
  filters: ListSearch;
}

/** Side panel of the list: enough to approve or decline. The map, the form and the result are on the request page. */
export function PrototypeRequestSummary({ request, filters }: Props) {
  const canProcess = useCan("prototype:process");
  const needsFormulation = canProcess && request.status === "formulating";

  function linkLabel() {
    if (needsFormulation) return "Continue formulation";
    if (request.status === "completed") return "View result";
    return "Open request";
  }

  return (
    <div className="divide-y text-[11px]">
      <section className="space-y-2 p-4">
        <div className="flex items-center gap-2">
          {request.targetHex && <ShadeSwatch hex={request.targetHex} className="size-7" />}
          <div className="min-w-0">
            <h2 className="truncate text-xs font-medium">{requestName(request)}</h2>
            <p className="truncate text-muted-foreground">
              {request.formatItemName} • {typeLabels[request.type]}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          <StatusBadge status={statusLabels[request.status]} />
          <Badge variant={request.priority === "high" ? "warning" : "neutral"} className="capitalize">
            {request.priority} priority
          </Badge>
        </div>
        <TargetLabelTags labels={request.targetLabels} />
      </section>

      <section className="p-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
          <dt className="text-muted-foreground">Target</dt>
          <dd className="text-right">{targetName(request)}</dd>
          {request.benchmark && (
            <>
              <dt className="text-muted-foreground">Benchmark</dt>
              <dd className="text-right">{benchmarkName(request.benchmark)}</dd>
            </>
          )}
          <dt className="text-muted-foreground">Requested by</dt>
          <dd className="text-right">{personName(request.requester)}</dd>
          <dt className="text-muted-foreground">Date</dt>
          <dd className="text-right">{formatDate(request.createdAt)}</dd>
        </dl>
        {request.description && <p className="mt-2 line-clamp-2 text-muted-foreground">{request.description}</p>}
      </section>

      <section className="p-4">
        <RequestWorkflow request={request} />
      </section>

      <section className="space-y-2 p-4">
        <RequestActions request={request} />
        <Link
          to="/color-bank/$requestId"
          params={{ requestId: request.id }}
          search={filters}
          className={cn(buttonVariants({ variant: needsFormulation ? "default" : "outline", size: "sm" }), "w-full")}
        >
          {linkLabel()} <ArrowRightIcon />
        </Link>
      </section>
    </div>
  );
}
