import { classifyColor } from "@color-bank-hub/contracts/color-classification";
import { hex, type Priority } from "@color-bank-hub/contracts/common";
import type { MappingCard } from "@color-bank-hub/contracts/mapping";
import { type PrototypeInput, type PrototypeType, prototypeInput } from "@color-bank-hub/contracts/prototype";
import { useForm, useStore } from "@tanstack/react-form";
import { useDeferredValue, useState } from "react";
import { useActiveConfig } from "@/api/classification-configs/classification-config-queries";
import { useMapping, useMappings } from "@/api/mappings/mapping-queries";
import { useShades } from "@/api/shades/shade-queries";
import { SearchInput, ShadeSwatch } from "@/components/shared/workspace-components";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useCreateRequest } from "../hooks/prototype-mutations";
import { benchmarkName } from "./request-labels";
import { SimilarColors } from "./similar-colors";
import { TargetLabelTags, TargetMap } from "./target-map";

const priorities: Priority[] = ["low", "medium", "high"];
const types: [PrototypeType, string][] = [
  ["gap_filling", "Gap filling"],
  ["benchmark_matching", "Benchmark matching"],
];
const isHex = (value: string) => hex.safeParse(value).success;

type Fields = Pick<PrototypeInput, "type" | "priority" | "brandNameNew" | "productNameNew" | "targetHex" | "description" | "benchmarkShadeId">;
const defaultValues: Fields = {
  type: "gap_filling",
  priority: "medium",
  brandNameNew: "",
  productNameNew: "",
  targetHex: "#b5485d",
  description: "",
};

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      className={cn(
        "rounded-full border px-3 py-0.5 text-xs transition-colors hover:bg-muted",
        active && "border-primary bg-primary/10 text-accent-foreground hover:bg-primary/10",
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

interface Props {
  open: boolean;
  /** The target color already filled in when the user comes from Find by color. */
  initialHex?: string;
  onOpenChange: (open: boolean) => void;
  onCreated: (id: string) => void;
}

export function NewPrototypeRequestDialog({ open, initialHex, onOpenChange, onCreated }: Props) {
  const create = useCreateRequest();

  // The user compares the target with a map: one they saved (Mine), or one the app makes for every product (System).
  const [library, setLibrary] = useState<"mine" | "all">("all");
  const [mapSearch, setMapSearch] = useState("");
  const [card, setCard] = useState<MappingCard | null>(null);
  const mappings = useMappings({ library, search: mapSearch || undefined, pageSize: 20 });
  const saved = useMapping(card?.kind === "mine" ? card.id : null);
  const [systemProductId, systemItemId] = card?.kind === "system" ? card.id.split(":") : [];
  const systemShades = useShades({ productId: systemProductId, productFormatItemId: Number(systemItemId), pageSize: 100 }, card?.kind === "system");
  const map = saved.data
    ? {
        name: saved.data.name,
        viewMode: saved.data.viewMode,
        axisX: saved.data.axisX,
        axisY: saved.data.axisY,
        productFormatItemId: saved.data.productFormatItemId,
        shades: saved.data.shades,
      }
    : card?.kind === "system" && systemShades.data
      ? // shortcut: a System map only shows the first 100 shades of the product, load more when a product has more.
        {
          name: card.name,
          viewMode: "season" as const,
          axisX: null,
          axisY: null,
          productFormatItemId: Number(systemItemId),
          shades: systemShades.data.items,
        }
      : null;

  /** Combines the form fields and the picked map into the request the API expects. */
  const toInput = (value: Fields) => ({
    ...value,
    description: value.description || undefined,
    benchmarkShadeId: value.type === "benchmark_matching" ? value.benchmarkShadeId : undefined,
    productFormatItemId: map?.productFormatItemId,
    targetMap: map && {
      name: map.name,
      viewMode: map.viewMode,
      ...(map.viewMode === "custom" && map.axisX && map.axisY ? { axisX: map.axisX, axisY: map.axisY } : {}),
      shadeIds: map.shades.map((shade) => shade.id),
    },
  });

  const form = useForm({
    defaultValues: { ...defaultValues, targetHex: initialHex ?? defaultValues.targetHex },
    validators: {
      // Checks the fields with the same schema as the API. Rules such as "benchmark matching needs a benchmark" are checked by the API.
      onSubmit: ({ value }) => {
        const result = prototypeInput.safeParse(toInput(value));
        if (result.success) return undefined;
        const fields: Record<string, string> = {};
        for (const issue of result.error.issues) fields[String(issue.path[0])] ??= issue.message;
        return { fields };
      },
    },
    onSubmit: ({ value }) =>
      create.mutate(prototypeInput.parse(toInput(value)), {
        onSuccess: (request) => {
          onCreated(request.id);
          close();
        },
      }),
  });
  const { type, targetHex, benchmarkShadeId } = useStore(form.store, (state) => state.values);

  // Dragging the color picker changes the target many times a second, so the similar colors follow with a small delay.
  const checkedHex = useDeferredValue(targetHex);

  const [benchmarkSearch, setBenchmarkSearch] = useState("");
  const benchmarks = useShades({ search: benchmarkSearch || undefined, origin: "external", pageSize: 20 }, type === "benchmark_matching");

  const config = useActiveConfig(map?.productFormatItemId ?? null);
  const labels = config.data && isHex(targetHex) ? classifyColor(targetHex, config.data) : null;

  const close = () => {
    form.reset();
    setCard(null);
    setMapSearch("");
    setBenchmarkSearch("");
    create.reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : !create.isPending && close())}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>New prototype request</DialogTitle>
          <DialogDescription>Pick the map you compared, place the target color on it, and tell R&D why it matters.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-5 md:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <div className="space-y-4">
            <form.Field name="type">
              {(field) => (
                <div className="grid gap-1.5 text-xs font-medium">
                  Request type
                  <div className="flex gap-2">
                    {types.map(([value, label]) => (
                      <Pill key={value} active={field.state.value === value} onClick={() => field.handleChange(value)}>
                        {label}
                      </Pill>
                    ))}
                  </div>
                </div>
              )}
            </form.Field>

            <div className="grid gap-1.5 text-xs font-medium">
              <div className="flex items-center justify-between">
                Compare with map
                <div className="flex gap-1.5">
                  <Pill active={library === "all"} onClick={() => setLibrary("all")}>
                    System
                  </Pill>
                  <Pill active={library === "mine"} onClick={() => setLibrary("mine")}>
                    Mine
                  </Pill>
                </div>
              </div>
              <SearchInput value={mapSearch} onValueChange={setMapSearch} placeholder="Search maps…" />
              <div className="max-h-36 overflow-y-auto rounded-md border font-normal">
                {mappings.data?.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={card?.id === item.id ? "true" : undefined}
                    className="flex w-full items-center gap-2 border-b px-3 py-2 text-left last:border-b-0 hover:bg-muted aria-current:bg-accent aria-current:text-accent-foreground"
                    onClick={() => {
                      setCard(item);
                      // A System map is named after its product ("Emina - Glossy Stain"), so the target brand and product can be filled in.
                      if (item.kind === "system") {
                        const [brand, ...product] = item.name.split(" - ");
                        form.setFieldValue("brandNameNew", brand);
                        form.setFieldValue("productNameNew", product.join(" - "));
                      }
                    }}
                  >
                    <span className="flex -space-x-1">
                      {item.swatches.slice(0, 4).map((hex) => (
                        <ShadeSwatch key={hex} hex={hex} className="size-3.5" />
                      ))}
                    </span>
                    <span className="truncate">{item.name}</span>
                    <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">{item.shadeCount} shades</span>
                  </button>
                ))}
                {mappings.data?.items.length === 0 && (
                  <p className="p-3 text-[11px] text-muted-foreground">{library === "mine" ? "No saved maps yet." : "No maps found."}</p>
                )}
              </div>
            </div>

            {type === "benchmark_matching" && (
              <form.Field name="benchmarkShadeId">
                {(field) => (
                  <div className="grid gap-1.5 text-xs font-medium">
                    Benchmark shade
                    <SearchInput
                      value={benchmarkSearch}
                      onValueChange={setBenchmarkSearch}
                      placeholder="Search competitor brand, product or shade…"
                    />
                    <div className="max-h-36 overflow-y-auto rounded-md border font-normal">
                      {benchmarks.data?.items.map((shade) => (
                        <button
                          key={shade.id}
                          type="button"
                          aria-current={benchmarkShadeId === shade.id ? "true" : undefined}
                          className="flex w-full items-center gap-2 border-b px-3 py-2 text-left last:border-b-0 hover:bg-muted aria-current:bg-accent aria-current:text-accent-foreground"
                          onClick={() => {
                            form.setFieldValue("benchmarkShadeId", shade.id);
                            form.setFieldValue("targetHex", shade.hex);
                          }}
                        >
                          <ShadeSwatch hex={shade.hex} className="size-3.5" />
                          <span className="truncate">
                            {benchmarkName({ brand: shade.brand.name, product: shade.product.name, name: shade.name })}
                          </span>
                        </button>
                      ))}
                      {benchmarks.data?.items.length === 0 && <p className="p-3 text-[11px] text-muted-foreground">No competitor shades found.</p>}
                    </div>
                    {field.state.meta.errors[0] && (
                      <span className="block text-[11px] font-normal text-destructive">{field.state.meta.errors[0]}</span>
                    )}
                  </div>
                )}
              </form.Field>
            )}

            <form.Field name="targetHex">
              {(field) => (
                <div className="grid gap-1.5 text-xs font-medium">
                  Target HEX
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Pick target color"
                      value={isHex(field.state.value) ? field.state.value : "#000000"}
                      disabled={type === "benchmark_matching"}
                      onChange={(event) => field.handleChange(event.target.value)}
                      className="size-8 shrink-0 cursor-pointer rounded border bg-transparent disabled:cursor-not-allowed"
                    />
                    <Input
                      value={field.state.value}
                      readOnly={type === "benchmark_matching"}
                      aria-invalid={!isHex(field.state.value)}
                      onChange={(event) => field.handleChange(event.target.value.trim())}
                      placeholder="#b5485d"
                    />
                  </div>
                  {type === "benchmark_matching" && (
                    <span className="text-[11px] font-normal text-muted-foreground">Taken from the benchmark shade.</span>
                  )}
                  {field.state.meta.errors[0] && <span className="block text-[11px] font-normal text-destructive">{field.state.meta.errors[0]}</span>}
                </div>
              )}
            </form.Field>

            <div className="grid grid-cols-2 gap-3">
              <form.Field name="brandNameNew">
                {(field) => (
                  <label className="grid gap-1.5 text-xs font-medium">
                    Target brand
                    <Input
                      value={field.state.value}
                      maxLength={255}
                      placeholder="e.g. Emina"
                      aria-invalid={field.state.meta.errors.length > 0}
                      onChange={(event) => field.handleChange(event.target.value)}
                    />
                    {field.state.meta.errors[0] && (
                      <span className="block text-[11px] font-normal text-destructive">{field.state.meta.errors[0]}</span>
                    )}
                  </label>
                )}
              </form.Field>
              <form.Field name="productNameNew">
                {(field) => (
                  <label className="grid gap-1.5 text-xs font-medium">
                    Target product
                    <Input
                      value={field.state.value}
                      maxLength={255}
                      placeholder="e.g. Glossy Stain"
                      aria-invalid={field.state.meta.errors.length > 0}
                      onChange={(event) => field.handleChange(event.target.value)}
                    />
                    {field.state.meta.errors[0] && (
                      <span className="block text-[11px] font-normal text-destructive">{field.state.meta.errors[0]}</span>
                    )}
                  </label>
                )}
              </form.Field>
            </div>

            <form.Field name="priority">
              {(field) => (
                <div className="grid gap-1.5 text-xs font-medium">
                  Priority
                  <div className="flex gap-2">
                    {priorities.map((priority) => (
                      <Button
                        key={priority}
                        type="button"
                        variant="outline"
                        size="sm"
                        className={cn(
                          "flex-1 capitalize",
                          field.state.value === priority && "border-primary bg-primary/10 text-accent-foreground hover:bg-primary/10",
                        )}
                        onClick={() => field.handleChange(priority)}
                      >
                        {priority}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </form.Field>

            <form.Field name="description">
              {(field) => (
                <label className="grid gap-1.5 text-xs font-medium">
                  Description / notes
                  <Textarea
                    rows={3}
                    maxLength={20000}
                    placeholder="Describe the gap this fills, or why this benchmark is a priority…"
                    value={field.state.value ?? ""}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                  {field.state.meta.errors[0] && <span className="block text-[11px] font-normal text-destructive">{field.state.meta.errors[0]}</span>}
                </label>
              )}
            </form.Field>
          </div>

          <div className="space-y-3">
            <h3 className="text-[10px] font-medium tracking-wide text-muted-foreground">TARGET ON THE MAP</h3>
            {map ? (
              <>
                <p className="text-xs font-medium">
                  {map.name} <span className="font-normal text-muted-foreground">• {map.shades.length} shades</span>
                </p>
                <TargetMap
                  shades={map.shades}
                  viewMode={map.viewMode}
                  axisX={map.axisX}
                  axisY={map.axisY}
                  productFormatItemId={map.productFormatItemId}
                  targetHex={targetHex}
                />
                <div className="space-y-1.5">
                  <p className="text-[10px] text-muted-foreground">Labels of the target (computed, not typed)</p>
                  {config.isPending ? <span className="text-[11px] text-muted-foreground">Loading…</span> : <TargetLabelTags labels={labels} />}
                </div>
                {isHex(checkedHex) && <SimilarColors targetHex={checkedHex} productFormatItemId={map.productFormatItemId} />}
              </>
            ) : (
              <div className="flex h-72 items-center justify-center rounded-md border border-dashed p-6 text-center text-[11px] text-muted-foreground">
                {card ? "Loading map…" : "Pick a map on the left to see where the target lands."}
              </div>
            )}
          </div>

          <DialogFooter className="md:col-span-2">
            <Button type="button" variant="outline" disabled={create.isPending} onClick={close}>
              Cancel
            </Button>
            {/* Disabled until a map is picked. Other missing fields show their error after the click. */}
            <Button type="submit" disabled={create.isPending || !map}>
              {create.isPending ? "Submitting…" : "Submit request"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
