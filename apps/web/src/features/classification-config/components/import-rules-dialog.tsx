import type { ClassificationConfig } from "@color-bank-hub/contracts/color-classification";
import { useState } from "react";
import { ApiError } from "@/components/shared/request-feedback";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useConfigVersions } from "../hooks/config-version-queries";

/** The parts that can be imported, one per tab of the editor, with the rule groups each one holds. */
const importParts = [
  { label: "Season and undertone", keys: ["season", "undertone"] },
  { label: "Color family, sub-columns, lightness rows and chroma", keys: ["colorFamily", "colorSub", "valueClass", "chromaClass"] },
  { label: "Hue circle (Hue Munsell)", keys: ["hueMunsell"] },
] as const satisfies { label: string; keys: (keyof ClassificationConfig)[] }[];

interface Props {
  /** Every other product format, to import from. */
  formats: { id: number; name: string }[];
  onClose: () => void;
  /** Gets the source's active rules and the chosen parts; the caller puts them in its draft. */
  onImport: (config: ClassificationConfig, keys: (keyof ClassificationConfig)[], sourceName: string) => void;
}

/** Picks another product format and the parts of its active rules to load into the draft. Nothing is saved here. */
export function ImportRulesDialog({ formats, onClose, onImport }: Props) {
  const [sourceId, setSourceId] = useState<number | null>(null);
  const [parts, setParts] = useState<boolean[]>(importParts.map(() => true));
  const versions = useConfigVersions(sourceId);
  const source = formats.find((format) => format.id === sourceId);
  const config = versions.data?.find((version) => version.isActive)?.config;

  function importRules() {
    if (!config || !source) return;
    onImport(
      config,
      importParts.flatMap((part, index) => (parts[index] ? part.keys : [])),
      source.name,
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import rules from another format</DialogTitle>
          <DialogDescription>
            The imported rules replace the ones in the editor. Nothing is saved until you review the preview and save.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <p className="text-xs font-medium">Import from</p>
          <Select value={sourceId === null ? null : String(sourceId)} onValueChange={(value) => value && setSourceId(Number(value))}>
            <SelectTrigger aria-label="Import from product format">
              <SelectValue>{() => source?.name ?? "Product format"}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {formats.map((format) => (
                <SelectItem key={format.id} value={String(format.id)}>
                  {format.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {versions.isError && <ApiError error={versions.error} retry={() => void versions.refetch()} />}
          {versions.data && !config && <p className="text-[11px] text-muted-foreground">{source?.name} has no rules yet.</p>}
        </div>
        <div className="grid gap-2">
          <p className="text-xs font-medium">Parts to import</p>
          {importParts.map((part, index) => (
            <Label key={part.label} className="flex items-center gap-2 text-xs font-normal">
              <Checkbox
                checked={parts[index]}
                onCheckedChange={(checked) => setParts(parts.map((value, at) => (at === index ? checked === true : value)))}
              />
              {part.label}
            </Label>
          ))}
          {/* Each part brings its own color model (HSL or LCh), since the cut-offs only mean something in that model. */}
          <p className="text-[11px] text-muted-foreground">
            Imported parts also take the source's color model (HSL or LCh), so the numbers keep their meaning.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={importRules} disabled={!config || !parts.some(Boolean)}>
            Import
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
