import type { PrototypeRequest } from "@color-bank-hub/contracts/prototype";
import { ShadeSwatch, StatusBadge } from "@/components/shared/workspace-components";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/date";
import { benchmarkName, personName, requestName, statusLabels, targetName } from "./request-labels";

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

function requestSubtitle(request: PrototypeRequest) {
  const parts = [request.formatItemName];
  if (request.type === "benchmark_matching") {
    parts.push("Benchmark match");
    if (request.benchmark) parts.push(benchmarkName(request.benchmark));
  } else {
    parts.push("Gap filling");
    // Labels are stored as enum values ("warm", "winter"): shown capitalized, "Warm Winter".
    const labels = [request.targetLabels?.undertone, request.targetLabels?.season]
      .filter((label) => label !== null && label !== undefined)
      .map(capitalize)
      .join(" ");
    if (labels) parts.push(labels);
  }
  return parts.join(" • ");
}

interface Props {
  request: PrototypeRequest;
  active: boolean;
  onSelect: () => void;
  /** Double click: a shortcut for the button of the summary panel. */
  onOpen: () => void;
}

export function PrototypeRequestRow({ request, active, onSelect, onOpen }: Props) {
  return (
    <button
      type="button"
      onClick={onSelect}
      onDoubleClick={onOpen}
      aria-current={active ? "true" : undefined}
      className="flex w-full items-start gap-3 border-b border-l-2 border-l-transparent px-5 py-3 text-left text-xs hover:bg-muted aria-current:border-l-primary aria-current:bg-accent"
    >
      {request.targetHex && <ShadeSwatch hex={request.targetHex} className="mt-0.5 size-7" />}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate">
            <strong className="font-medium">{requestName(request)}</strong>
            <span className="text-muted-foreground"> • {targetName(request)}</span>
          </p>
          <div className="flex shrink-0 gap-1.5">
            <StatusBadge status={statusLabels[request.status]} />
            <Badge variant={request.priority === "high" ? "warning" : "neutral"} className="capitalize">
              {request.priority} priority
            </Badge>
          </div>
        </div>
        <p className="truncate text-[11px] text-muted-foreground">{requestSubtitle(request)}</p>
        <p className="truncate text-[10px] text-muted-foreground">
          Requested {formatDate(request.createdAt)} by {personName(request.requester)}
        </p>
      </div>
    </button>
  );
}
