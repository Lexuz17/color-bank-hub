import type { ConfigVersion } from "@color-bank-hub/contracts/color-classification";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/date";
import { useActivateConfigVersion } from "../hooks/config-version-mutations";

interface Props {
  formatName: string;
  versions: ConfigVersion[];
  /** Activating reloads the editor, so unsaved changes would be lost. */
  hasUnsavedChanges: boolean;
}

/** Every saved version of a format's rules. An older one can be made active again. */
export function ConfigVersions({ formatName, versions, hasUnsavedChanges }: Props) {
  const activate = useActivateConfigVersion();
  const [confirming, setConfirming] = useState<ConfigVersion | null>(null);

  return (
    <>
      <section className="rounded-md border bg-card">
        <header className="border-b px-4 py-2">
          <h3 className="text-sm font-medium">Versions</h3>
          <p className="text-[11px] text-muted-foreground">Every save adds a version. Activate an older one to go back to it.</p>
        </header>
        <ul className="divide-y text-xs">
          {versions.map((version) => (
            <li key={version.id} className="flex items-center gap-3 px-4 py-2.5">
              <span className="font-medium">v{version.version}</span>
              <div className="min-w-0 flex-1">
                <p className="text-muted-foreground">{formatDateTime(version.createdAt)}</p>
                {version.note && <p className="break-words">{version.note}</p>}
              </div>
              {version.isActive ? (
                <Badge variant="success">Active</Badge>
              ) : (
                <Button size="xs" variant="outline" onClick={() => setConfirming(version)}>
                  Activate
                </Button>
              )}
            </li>
          ))}
        </ul>
      </section>
      <AlertDialog open={confirming !== null} onOpenChange={(open) => !open && setConfirming(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Activate version {confirming?.version} of {formatName}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              All {formatName} shades are re-classified with its rules, and Color Database and Shade Mapping show the new labels right away. Saved
              mappings do not change.{hasUnsavedChanges && " Your unsaved changes are discarded."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={activate.isPending}
              onClick={() => confirming && activate.mutate(confirming.id, { onSettled: () => setConfirming(null) })}
            >
              Activate and re-classify
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
