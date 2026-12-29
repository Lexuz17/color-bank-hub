import { hex as hexSchema } from "@color-bank-hub/contracts/common";
import type { Shade } from "@color-bank-hub/contracts/shade";
import { Link } from "@tanstack/react-router";
import { type ReactNode, useDeferredValue, useState } from "react";
import { useProductFormats } from "@/api/product-formats/product-format-queries";
import { ApiError } from "@/components/shared/request-feedback";
import { SearchSelect } from "@/components/shared/search-select";
import { LoadingState } from "@/components/shared/workspace-components";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useCan } from "@/features/auth/hooks/use-can";
import { useNearestPrototypes, useNearestShades } from "@/api/color-match/color-match-queries";
import { ColorMatchRow } from "./color-match-row";
import { ShadeRecipe } from "./shade-recipe";

const ALL_FORMATS = "all";

interface Props {
  /** Sub-category to start with: the one open in the table. */
  initialItemId?: number;
  selected: Map<string, Shade>;
  onToggle: (shade: Shade, checked: boolean) => void;
  onMap: () => void;
  onClose: () => void;
}

function Group({ title, empty, isEmpty, children }: { title: string; empty: string; isEmpty: boolean; children: ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-[10px] font-medium tracking-wide text-muted-foreground">{title}</h3>
      {isEmpty ? <p className="text-[11px] text-muted-foreground">{empty}</p> : <ul className="rounded-md border">{children}</ul>}
    </section>
  );
}

/** "Do we already have this color?": completed prototypes, our shades and competitor shades nearest to a HEX. */
export function FindByColorDialog({ initialItemId, selected, onToggle, onMap, onClose }: Props) {
  const canRequest = useCan("prototype:create");
  const canSeeAllPrototypes = useCan("prototype:process");
  const formats = useProductFormats();
  const [hexText, setHexText] = useState("");
  const [itemId, setItemId] = useState(initialItemId ? String(initialItemId) : ALL_FORMATS);
  const [openShadeId, setOpenShadeId] = useState<string | null>(null);

  // "a5404e" pasted without # is accepted too.
  const typed = hexText.trim();
  const parsed = hexSchema.safeParse(typed.startsWith("#") ? typed : `#${typed}`);
  const targetHex = useDeferredValue(parsed.data);
  const params = { hex: targetHex ?? "", productFormatItemId: itemId === ALL_FORMATS ? undefined : Number(itemId) };
  const shades = useNearestShades(params, !!targetHex);
  const prototypes = useNearestPrototypes(params, !!targetHex);
  const error = shades.error ?? prototypes.error;

  const formatOptions: [string, string][] = [
    [ALL_FORMATS, "All formats"],
    ...(formats.data ?? []).flatMap((format) => format.items.map((item): [string, string] => [String(item.id), `${format.name} · ${item.name}`])),
  ];

  const shadeRow = (shade: Shade) => {
    const isOpen = openShadeId === shade.id;
    return (
      <ColorMatchRow
        key={shade.id}
        targetHex={targetHex ?? shade.hex}
        hex={shade.hex}
        title={shade.name}
        subtitle={`${shade.brand.name} • ${shade.product.name} • ${shade.formatItem.name}`}
        leading={
          <Checkbox checked={selected.has(shade.id)} onCheckedChange={(checked) => onToggle(shade, !!checked)} aria-label={`Select ${shade.name}`} />
        }
        action={
          <Button variant="outline" size="xs" aria-expanded={isOpen} onClick={() => setOpenShadeId(isOpen ? null : shade.id)}>
            {isOpen ? "Hide" : "View"}
          </Button>
        }
      >
        {isOpen && <ShadeRecipe shadeId={shade.id} />}
      </ColorMatchRow>
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Find by color</DialogTitle>
          <DialogDescription>Enter a target color to see if we already made something close, before starting a new trial.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid content-start gap-1.5 text-xs font-medium">
            <label htmlFor="find-by-color-hex">Target HEX</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Pick target color"
                value={parsed.data ?? "#ffffff"}
                onChange={(event) => setHexText(event.target.value)}
                className="size-8 shrink-0 cursor-pointer rounded border bg-transparent"
              />
              <Input
                id="find-by-color-hex"
                value={hexText}
                placeholder="e.g. #a5404e"
                aria-invalid={!!typed && !parsed.success}
                onChange={(event) => setHexText(event.target.value)}
              />
            </div>
            {typed && !parsed.success && <span className="text-[11px] font-normal text-destructive">Use a six-digit HEX code</span>}
          </div>
          <div className="grid content-start gap-1.5 text-xs font-medium">
            <label htmlFor="find-by-color-format">Format</label>
            <SearchSelect
              id="find-by-color-format"
              value={itemId}
              placeholder="Select format"
              options={formatOptions}
              className="h-8"
              onChange={setItemId}
            />
          </div>
        </div>

        <div className="min-h-40 flex-1 space-y-4 overflow-y-auto">
          {!targetHex ? (
            <p className="py-12 text-center text-[11px] text-muted-foreground">The nearest colors show here.</p>
          ) : error ? (
            <ApiError
              error={error}
              retry={() => {
                void shades.refetch();
                void prototypes.refetch();
              }}
            />
          ) : !shades.data || !prototypes.data ? (
            <LoadingState label="Finding colors…" />
          ) : (
            <>
              <Group
                title={canSeeAllPrototypes ? "COMPLETED PROTOTYPES" : "YOUR COMPLETED PROTOTYPES"}
                empty="No completed prototypes in this format yet."
                isEmpty={prototypes.data.length === 0}
              >
                {prototypes.data.map((prototype) => (
                  <ColorMatchRow
                    key={prototype.id}
                    targetHex={targetHex}
                    hex={prototype.targetHex}
                    title={prototype.autoName ?? "Prototype"}
                    subtitle={[prototype.brandNameNew, prototype.productNameNew, prototype.formatItemName].filter(Boolean).join(" • ")}
                    action={
                      // A new tab, so these results stay open.
                      <Button
                        variant="outline"
                        size="xs"
                        nativeButton={false}
                        render={<Link to="/color-bank/$requestId" params={{ requestId: prototype.id }} target="_blank" />}
                      >
                        Open
                      </Button>
                    }
                  />
                ))}
              </Group>
              <Group title="OUR SHADES" empty="No own shades in this format yet." isEmpty={shades.data.own.length === 0}>
                {shades.data.own.map(shadeRow)}
              </Group>
              <Group title="COMPETITORS" empty="No competitor shades in this format yet." isEmpty={shades.data.external.length === 0}>
                {shades.data.external.map(shadeRow)}
              </Group>
              <p className="text-[11px] text-muted-foreground">
                Nearest first, by hue (ΔH) and lightness (ΔL). ΔC is the difference in chroma and does not change the order: a high ΔC means one of
                the two colors is more muted. The nearest color can still be far away, so check the numbers.
              </p>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" disabled={selected.size === 0} onClick={onMap}>
            Map selected{selected.size > 0 && ` (${selected.size})`}
          </Button>
          {canRequest &&
            (targetHex ? (
              <Button nativeButton={false} render={<Link to="/color-bank" search={{ newHex: targetHex }} />}>
                Request new prototype
              </Button>
            ) : (
              <Button disabled>Request new prototype</Button>
            ))}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
