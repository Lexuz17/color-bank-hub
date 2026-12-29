import type { Season, Undertone } from "@color-bank-hub/contracts/common";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImageIcon, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "./workspace-components";
import { Alert, AlertDescription } from "@/components/ui/alert";

export interface ShadeProfile {
  brand: string;
  product: string;
  shade: string;
  hex: string;
  undertone: Undertone | null;
  season: Season | null;
  hueMunsell?: string | null;
  valueClass?: string | null;
  chromaClass?: string | null;
  similarShades?: { id: string; brand: string; product: string; shade: string; hex: string; lipPhotoUrl?: string | null; gap?: string }[];
  similarLoading?: boolean;
  format?: string;
  tags?: string[];
  benchmarkedTo?: string[];
  benchmarkFor?: string[];
  lipPhotoUrl?: string;
  swatchPhotoUrl?: string;
  ingredients?: string;
  mayContain?: string;
  composition?: { name: string; percentage: number }[];
}

function contrastColor(hex: string) {
  const match = /^#([\da-f]{6})$/i.exec(hex);
  if (!match) return "#000000";
  const channels = match[1].match(/[\da-f]{2}/gi)?.map((channel) => Number.parseInt(channel, 16));
  if (channels?.length !== 3) return "#000000";
  const [red, green, blue] = channels;
  const perceivedBrightness = (red * 299 + green * 587 + blue * 114) / 1000 / 255;
  return perceivedBrightness >= 0.55 ? "#000000" : "#ffffff";
}

export function ProductDetailPanel({ shade }: { shade: ShadeProfile }) {
  const [expanded, setExpanded] = useState(false);
  const [showRule, setShowRule] = useState(false);
  const similarShadesRef = useRef<HTMLDivElement>(null);

  function scrollSimilarShades(direction: -1 | 1) {
    similarShadesRef.current?.scrollBy({ left: direction * 160, behavior: "smooth" });
  }

  return (
    <div className="text-[11px]">
      <h2 className="border-b px-4 py-3 text-[10px] font-medium tracking-wide">SHADE DETAIL</h2>
      <section className="space-y-3 border-b p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="min-w-0 text-sm font-medium wrap-break-word">{shade.shade}</h3>
            <code
              className="shrink-0 rounded-sm px-1.5 py-0.5 text-[10px] font-semibold"
              style={{ backgroundColor: shade.hex, color: contrastColor(shade.hex) }}
            >
              {shade.hex}
            </code>
          </div>
          <p>
            {shade.brand} • {shade.product}
          </p>
          {shade.format && <p className="text-muted-foreground">{shade.format}</p>}
        </div>
        <div className="flex flex-wrap gap-1">
          {shade.undertone && <StatusBadge status={shade.undertone} />}
          {shade.season && <StatusBadge status={shade.season} />}
          {shade.hueMunsell && <Badge variant="secondary">Hue {shade.hueMunsell}</Badge>}
          {shade.valueClass && <Badge variant="secondary">{shade.valueClass} Value</Badge>}
          {shade.chromaClass && <Badge variant="secondary">{shade.chromaClass} Chroma</Badge>}
          {shade.tags?.map((tag) => (
            <Badge key={tag} variant="secondary">
              {tag}
            </Badge>
          ))}
          {!shade.undertone && !shade.season && !shade.hueMunsell && !shade.valueClass && !shade.chromaClass && !shade.tags?.length && (
            <span className="text-muted-foreground">Not classified</span>
          )}
        </div>
      </section>
      <section className="grid grid-cols-2 gap-2 border-b p-4">
        {shade.lipPhotoUrl ? (
          <img src={shade.lipPhotoUrl} alt="Shade on lips" className="aspect-4/3 w-full rounded-md object-cover" />
        ) : (
          <div className="flex aspect-4/3 flex-col items-center justify-center gap-1 rounded-md bg-muted text-[10px] text-muted-foreground">
            <ImageIcon className="size-5" />
            No lip photo
          </div>
        )}
        {shade.swatchPhotoUrl ? (
          <img src={shade.swatchPhotoUrl} alt="Shade swatch" className="aspect-4/3 w-full rounded-md object-cover" />
        ) : (
          <div className="flex aspect-4/3 flex-col items-center justify-center gap-1 rounded-md bg-muted text-[10px] text-muted-foreground">
            <ImageIcon className="size-5" />
            No swatch photo
          </div>
        )}
      </section>
      {!!(shade.benchmarkedTo?.length || shade.benchmarkFor?.length) && (
        <section className="space-y-2 border-b p-4">
          <h3 className="text-[10px] text-muted-foreground">BENCHMARK</h3>
          <Alert variant="info">
            <Info />
            <AlertDescription>
              {!!shade.benchmarkedTo?.length && <p>Benchmarked to: {shade.benchmarkedTo.join(", ")}</p>}
              {!!shade.benchmarkFor?.length && <p>Benchmark for: {shade.benchmarkFor.join(", ")}</p>}
            </AlertDescription>
          </Alert>
        </section>
      )}
      {(shade.ingredients || shade.mayContain) && (
        <section className="space-y-2 border-b p-4">
          <h3 className="text-[10px] text-muted-foreground">INGREDIENTS</h3>
          {shade.ingredients && (
            <>
              <p className={expanded ? "leading-relaxed" : "line-clamp-4 leading-relaxed"}>{shade.ingredients}</p>
              <Button size="xs" variant="link" className="h-auto p-0" onClick={() => setExpanded(!expanded)}>
                {expanded ? "Show less" : "Show more"}
              </Button>
            </>
          )}
          {shade.mayContain && <p className="leading-relaxed">May contain: {shade.mayContain}</p>}
        </section>
      )}
      {!!shade.composition?.length && (
        <section className="space-y-3 border-b p-4">
          <h3 className="text-[10px] text-muted-foreground">COLOR COMPOSITION</h3>
          {shade.composition.map((item) => (
            <div key={item.name}>
              <div className="mb-1 flex justify-between gap-2">
                <span>{item.name}</span>
                <span className="tabular-nums">{item.percentage}%</span>
              </div>
              <div className="h-1 rounded bg-muted">
                <div
                  className="h-full rounded bg-primary"
                  style={{
                    width: `${Math.max(0, Math.min(100, item.percentage))}%`,
                  }}
                />
              </div>
            </div>
          ))}
          <p className="text-[10px] text-muted-foreground">Color composition is only available for own products.</p>
        </section>
      )}

      {(shade.similarShades || shade.similarLoading) && (
        <section className="space-y-2 border-b p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[10px] font-medium tracking-wide text-muted-foreground">SIMILAR SHADES (BY COLOR)</h3>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                size="icon-xs"
                variant={showRule ? "secondary" : "ghost"}
                aria-label="How similar shades are found"
                aria-expanded={showRule}
                onClick={() => setShowRule(!showRule)}
              >
                <Info />
              </Button>
              {!!shade.similarShades?.length && (
                <>
                  <Button size="icon-xs" variant="outline" aria-label="Previous similar shades" onClick={() => scrollSimilarShades(-1)}>
                    <ChevronLeft />
                  </Button>
                  <Button size="icon-xs" variant="outline" aria-label="Next similar shades" onClick={() => scrollSimilarShades(1)}>
                    <ChevronRight />
                  </Button>
                </>
              )}
            </div>
          </div>
          {showRule && (
            // Keep in step with findSimilarShades in apps/api/src/repositories/shade-repository.ts.
            <p className="rounded-md bg-muted p-2 text-[10px] leading-relaxed text-muted-foreground">
              Shades from other products in the sub-categories this shade can be benchmarked with. The 8 nearest by hue (LCh) and lightness only, not
              ΔE: 15° of hue counts as much as 8 of lightness. Near-gray shades (chroma below 10) match on lightness only. ΔH and ΔL on each card show
              how far it is.
            </p>
          )}
          {shade.similarLoading && <p className="text-muted-foreground">Finding similar shades…</p>}
          {!shade.similarLoading && !shade.similarShades?.length && (
            <p className="text-muted-foreground">No similar shades from other products yet. Click ⓘ to see how they are found.</p>
          )}
          <div ref={similarShadesRef} className="flex gap-2 overflow-x-auto scroll-smooth pb-1">
            {shade.similarShades?.map((similar) => (
              <article key={similar.id} className="w-36 shrink-0 overflow-hidden rounded-md border bg-card">
                {similar.lipPhotoUrl ? (
                  <img
                    src={similar.lipPhotoUrl}
                    alt={`${similar.brand} ${similar.product} ${similar.shade}`}
                    className="aspect-4/3 w-full object-cover"
                  />
                ) : (
                  <div role="img" aria-label={`Swatch ${similar.hex}`} className="aspect-4/3 w-full" style={{ backgroundColor: similar.hex }} />
                )}
                <div className="space-y-0.5 p-2 text-[11px] leading-tight">
                  <p className="truncate text-muted-foreground">{similar.brand}</p>
                  <p className="line-clamp-2 font-medium">
                    {similar.product} · {similar.shade}
                  </p>
                  {similar.gap && <p className="text-[10px] text-muted-foreground tabular-nums">{similar.gap}</p>}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
