import { AlertTriangle, FlaskConical, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface Props {
  mode: "warning" | "blocked";
  formats: { name: string; note: string }[];
  continueLabel: string;
  onBack: () => void;
  onContinue: () => void;
}

export function CrossFormatDialog({ mode, formats, continueLabel, onBack, onContinue }: Props) {
  const canContinue = mode === "warning";
  return (
    <Dialog open onOpenChange={(open) => !open && onBack()}>
      <DialogContent className="max-w-lg space-y-3">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-warning text-warning-foreground">
              <AlertTriangle className="size-5" />
            </div>
            <div className="space-y-1">
              <DialogTitle className="text-base font-semibold">Cross-format selection detected</DialogTitle>
              <DialogDescription className="text-xs leading-normal text-muted-foreground">
                {canContinue
                  ? "You're mixing sub-categories with different base ingredients. The map will still generate."
                  : "These sub-categories cannot be mapped together. Only Powder Blush ↔ Liquid Blush and Lip Velvet ↔ Lip Matte can be combined."}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-3 text-xs">
          <div>
            <p className="mb-1.5 font-medium text-foreground">Formats in this selection:</p>
            <div className="flex flex-wrap gap-2">
              {formats.map((format) => (
                <div key={format.name} className="flex items-center gap-2 rounded-lg border bg-muted/50 px-3 py-1.5 font-medium">
                  <span className="size-1.5 rounded-full bg-primary" />
                  <span>{format.name}</span>
                  <span className="text-[10px] text-muted-foreground">({format.note})</span>
                </div>
              ))}
            </div>
          </div>

          {canContinue && (
            <>
              <div className="flex items-center gap-1.5 rounded-lg bg-warning p-3 font-semibold text-warning-foreground">
                <FlaskConical className="size-4" />
                Pay attention to base ingredients
              </div>
              <div className="flex items-start gap-2 rounded-lg bg-success p-3 text-success-foreground">
                <Users className="mt-0.5 size-4 shrink-0" />
                <p className="text-[11px] leading-relaxed">
                  <strong>Consult R&D before cross-benchmark</strong> — if you plan to use a shade from a different format as a benchmark target, loop
                  in the R&D team first to validate the formulation approach.
                </p>
              </div>
            </>
          )}
        </div>

        <DialogFooter className="flex flex-row items-center justify-between pt-2 sm:justify-between">
          <Button type="button" variant="outline" size="sm" onClick={onBack}>
            Go back & review
          </Button>
          {canContinue && (
            <Button type="button" size="sm" onClick={onContinue}>
              {continueLabel}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
