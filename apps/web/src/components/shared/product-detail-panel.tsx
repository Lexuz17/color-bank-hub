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
  undertone: "Warm" | "Neutral" | "Cool" | null;
  season: "Spring" | "Summer" | "Autumn" | "Winter" | "Neutral" | null;
  hueMunsell?: string | null;
  valueClass?: string | null;
  chromaClass?: string | null;
  similarShades?: { id: string; brand: string; product: string; shade: string; hex: string; lipPhotoUrl?: string | null }[];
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

const classificationTagStyle = { backgroundColor: "#efeeeb", color: "#292724" };

function contrastColor(hex: string) {
  const match = /^#([\da-f]{6})$/i.exec(hex);
  if (!match) return "#000000";
  const channels = match[1].match(/[\da-f]{2}/gi)?.map((channel) => Number.parseInt(channel, 16) / 255);
  if (channels?.length !== 3) return "#000000";
  const [red, green, blue] = channels.map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  const contrastWithBlack = (luminance + 0.05) / 0.05;
  const contrastWithWhite = 1.05 / (luminance + 0.05);
  return contrastWithBlack >= contrastWithWhite ? "#000000" : "#ffffff";
}

export function ProductDetailPanel({ shade }: { shade: ShadeProfile }) {
  const [expanded, setExpanded] = useState(false);
  const similarShadesRef = useRef<HTMLDivElement>(null);

  function scrollSimilarShades(direction: -1 | 1) {
    similarShadesRef.current?.scrollBy({ left: direction * 160, behavior: "smooth" });
  }

  return (
    <div className="text-[11px]">
      <h2 className="border-b px-4 py-3 text-[10px] font-medium tracking-wide">PRODUCT DETAIL</h2>
      <section className="space-y-1.5 border-b p-3">
        <div className="flex items-center justify-between">
          <strong className="font-medium">{shade.brand}</strong>
          <code className="rounded-sm px-1.5 py-0.5 text-[10px]" style={{ backgroundColor: shade.hex, color: contrastColor(shade.hex) }}>
            {shade.hex}
          </code>
        </div>
        <p>
          {shade.product} • {shade.shade}
        </p>
        <div className="flex flex-wrap gap-1">
          {shade.undertone && <StatusBadge status={shade.undertone} />}
          {shade.season && <StatusBadge status={shade.season} />}
          {shade.hueMunsell && (
            <Badge variant="secondary" style={classificationTagStyle}>
              Hue {shade.hueMunsell}
            </Badge>
          )}
          {shade.valueClass && (
            <Badge variant="secondary" style={classificationTagStyle}>
              {shade.valueClass} Value
            </Badge>
          )}
          {shade.chromaClass && (
            <Badge variant="secondary" style={classificationTagStyle}>
              {shade.chromaClass} Chroma
            </Badge>
          )}
          {shade.tags?.map((tag) => (
            <Badge key={tag} variant="secondary" style={classificationTagStyle}>
              {tag}
            </Badge>
          ))}
          {!shade.undertone && !shade.season && !shade.hueMunsell && !shade.valueClass && !shade.chromaClass && !shade.tags?.length && (
            <span className="text-muted-foreground">Not classified</span>
          )}
        </div>
      </section>
      <section className="grid grid-cols-2 gap-2 border-b p-3">
        {shade.lipPhotoUrl ? (
          <img src={shade.lipPhotoUrl} alt="Shade on lips" className="aspect-square w-full rounded-md object-cover" />
        ) : (
          <div className="flex aspect-square flex-col items-center justify-center gap-1 rounded-md bg-muted text-[10px] text-muted-foreground">
            <ImageIcon className="size-5" />
            No lip photo
          </div>
        )}
        {shade.swatchPhotoUrl ? (
          <img src={shade.swatchPhotoUrl} alt="Shade swatch" className="aspect-square w-full rounded-md object-cover" />
        ) : (
          // Placeholder: the shade's own color stands in for the swatch photo.
          <div
            role="img"
            aria-label={`Swatch ${shade.hex}`}
            className="aspect-square rounded-md border border-foreground/10"
            style={{ backgroundColor: shade.hex }}
          />
        )}
      </section>
      {!!(shade.benchmarkedTo?.length || shade.benchmarkFor?.length) && (
        <section className="space-y-2 border-b p-4">
          <h3 className="text-[10px] text-muted-foreground">BENCHMARK</h3>
          <Alert variant="info">
            <Info />
            <AlertDescription>
              {shade.benchmarkedTo?.map((name) => (
                <p key={name}>Benchmarked to: {name}</p>
              ))}
              {shade.benchmarkFor?.map((name) => (
                <p key={name}>Benchmark for: {name}</p>
              ))}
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
        <section className="space-y-3 p-4">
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
      {!!shade.similarShades?.length && (
        <section className="space-y-2 border-b p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[10px] font-medium tracking-wide text-muted-foreground">SIMILAR SHADES (BY COLOR)</h3>
            <div className="flex shrink-0 items-center gap-1">
              <Button size="icon-xs" variant="outline" aria-label="Previous similar shades" onClick={() => scrollSimilarShades(-1)}>
                <ChevronLeft />
              </Button>
              <Button size="icon-xs" variant="outline" aria-label="Next similar shades" onClick={() => scrollSimilarShades(1)}>
                <ChevronRight />
              </Button>
            </div>
          </div>
          <div ref={similarShadesRef} className="flex gap-2 overflow-x-auto scroll-smooth pb-1">
            {shade.similarShades.map((similar) => (
              <article key={similar.id} className="w-36 shrink-0 overflow-hidden rounded-md border bg-card">
                {similar.lipPhotoUrl ? (
                  <img
                    src={similar.lipPhotoUrl}
                    alt={`${similar.brand} ${similar.product} ${similar.shade}`}
                    className="aspect-[4/3] w-full object-cover"
                  />
                ) : (
                  <div role="img" aria-label={`Swatch ${similar.hex}`} className="aspect-[4/3] w-full" style={{ backgroundColor: similar.hex }} />
                )}
                <div className="space-y-0.5 p-2 text-[11px] leading-tight">
                  <p className="truncate text-muted-foreground">{similar.brand}</p>
                  <p className="line-clamp-2 font-medium">
                    {similar.product} · {similar.shade}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
