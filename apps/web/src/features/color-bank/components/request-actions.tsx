import type { PrototypeRequest } from "@color-bank-hub/contracts/prototype";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useCan } from "@/features/auth/hooks/use-can";
import { useTransitionRequest } from "../hooks/prototype-mutations";

export function RequestActions({ request }: { request: PrototypeRequest }) {
  const canProcess = useCan("prototype:process");
  const canDecide = useCan("prototype:decide");
  const transition = useTransitionRequest(request.id);
  const [confirm, setConfirm] = useState<"approved" | "declined" | null>(null);
  const [declineReason, setDeclineReason] = useState("");

  if (request.status === "approved" && canProcess)
    return (
      <Button size="sm" className="w-full" disabled={transition.isPending} onClick={() => transition.mutate({ status: "formulating" })}>
        Start formulation
      </Button>
    );
  if (request.status !== "pending") return null;
  if (!canDecide) return <p className="text-muted-foreground">Waiting for an admin to approve.</p>;

  return (
    <>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" className="flex-1" onClick={() => setConfirm("declined")}>
          Decline
        </Button>
        <Button size="sm" className="flex-1" onClick={() => setConfirm("approved")}>
          Approve
        </Button>
      </div>
      <Dialog open={!!confirm} onOpenChange={(open) => !open && !transition.isPending && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirm === "declined" ? "Decline request?" : "Approve request?"}</DialogTitle>
            <DialogDescription>
              {confirm === "declined" ? "The requester sees the reason." : "The request gets its name and R&D can start the formulation."}
            </DialogDescription>
          </DialogHeader>
          {confirm === "declined" && (
            <label className="grid gap-1.5 text-xs font-medium">
              Reason
              <Textarea value={declineReason} maxLength={2000} onChange={(event) => setDeclineReason(event.target.value)} />
            </label>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={transition.isPending} onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant={confirm === "declined" ? "destructive" : "default"}
              disabled={transition.isPending || (confirm === "declined" && !declineReason.trim())}
              onClick={() =>
                confirm &&
                transition.mutate(
                  { status: confirm, ...(confirm === "declined" ? { declineReason: declineReason.trim() } : {}) },
                  { onSuccess: () => setConfirm(null) },
                )
              }
            >
              {transition.isPending ? "Updating…" : confirm === "declined" ? "Decline" : "Approve"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
