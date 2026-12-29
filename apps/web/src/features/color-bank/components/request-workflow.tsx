import type { PrototypeRequest, PrototypeStatus } from "@color-bank-hub/contracts/prototype";
import { CheckIcon, XIcon } from "lucide-react";
import { formatDateTime } from "@/lib/date";
import { cn } from "@/lib/utils";
import { personName, statusLabels } from "./request-labels";

const stages: PrototypeStatus[] = ["pending", "approved", "formulating", "completed"];

function reachedBy(request: PrototypeRequest, status: PrototypeStatus) {
  if (status === "pending") return { actor: personName(request.requester), time: request.createdAt };
  const change = request.statusChanges.find((item) => item.status === status);
  if (!change) return undefined;
  return { actor: change.actor ? personName(change.actor) : "Deleted user", time: change.createdAt };
}

/** Every step of the request with the person and the time. */
export function RequestWorkflow({ request }: { request: PrototypeRequest }) {
  const steps: PrototypeStatus[] = request.status === "declined" ? ["pending", "declined"] : stages;
  const current = steps.indexOf(request.status);

  return (
    <ol aria-label="Workflow progress">
      {steps.map((status, index) => {
        const reached = reachedBy(request, status);
        const isDone = index < current || request.status === "completed";
        const isCurrent = index === current && !isDone;
        const isDeclined = status === "declined";
        return (
          <li key={status} aria-current={isCurrent ? "step" : undefined} className="group relative flex gap-2.5 pb-4 last:pb-0">
            {/* Line to the next step. */}
            <span className="absolute top-5 bottom-0 left-2.5 w-px bg-border group-last:hidden" />
            <span
              className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px] text-muted-foreground",
                isDone && "border-transparent bg-success text-success-foreground",
                isCurrent && "border-primary bg-primary text-primary-foreground",
                isDeclined && "border-transparent bg-destructive text-white",
              )}
            >
              {isDeclined ? <XIcon className="size-3" /> : isDone ? <CheckIcon className="size-3" /> : index + 1}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className={cn("font-medium", !isDone && !isCurrent && "font-normal text-muted-foreground")}>{statusLabels[status]}</p>
              {reached && (
                <>
                  <p>{reached.actor}</p>
                  <p className="text-muted-foreground">{formatDateTime(reached.time)}</p>
                </>
              )}
              {isDeclined && <p className="mt-1 whitespace-pre-wrap">Reason: {request.declineReason}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
