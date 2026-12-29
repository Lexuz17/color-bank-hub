import type { Season, Undertone } from "@color-bank-hub/contracts/common";
import type { TargetLabels } from "@color-bank-hub/contracts/prototype";
import type { Shade } from "@color-bank-hub/contracts/shade";
import { useActiveConfig } from "@/api/classification-configs/classification-config-queries";
import type { AxisKey } from "@/components/shared/map-axes";
import { ShadeMap } from "@/components/shared/shade-map";
import { StatusBadge } from "@/components/shared/workspace-components";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface MapProps {
  shades: Shade[];
  viewMode: "season" | "color_family" | "hue_circle" | "custom";
  axisX: string | null;
  axisY: string | null;
  productFormatItemId: number;
  targetHex: string | null;
  /** Numbers on the axes. */
  showScale?: boolean;
  className?: string;
}

/** The compared map with the target as a ringed dot. Labels use the format's active config. */
export function TargetMap({ shades, viewMode, axisX, axisY, productFormatItemId, targetHex, showScale = false, className }: MapProps) {
  const config = useActiveConfig(productFormatItemId);
  return (
    <div className={cn("h-72 overflow-hidden rounded-md border bg-card", className)}>
      <ShadeMap
        shades={shades}
        view={viewMode}
        axisX={(axisX ?? "lchC") as AxisKey}
        axisY={(axisY ?? "hslL") as AxisKey}
        config={config.data}
        showPhoto={false}
        showScale={showScale}
        hideProductName
        compact
        activeId={null}
        onOpen={() => {}}
        target={targetHex && /^#[0-9a-f]{6}$/i.test(targetHex) ? { hex: targetHex } : undefined}
      />
    </div>
  );
}

/** Tone, season, hue, family, value and chroma tags, computed by the system from the target HEX. */
export function TargetLabelTags({ labels }: { labels: TargetLabels | null }) {
  if (!labels) return <span className="text-[11px] text-muted-foreground">Not classified</span>;
  const { undertone, season, hueMunsell, colorFamily, valueClass, chromaClass } = labels;
  return (
    <div className="flex flex-wrap gap-1">
      {/* The config only allows enum labels for undertone and season (classification-config-service checkRules). */}
      {undertone && <StatusBadge status={undertone as Undertone} />}
      {season && <StatusBadge status={season as Season} />}
      {/* Value and chroma use the same words ("Medium"), so they say which one they are. */}
      {[hueMunsell, colorFamily, valueClass && `${valueClass} value`, chromaClass && `${chromaClass} chroma`].map(
        (label) =>
          label && (
            <Badge key={label} variant="secondary">
              {label}
            </Badge>
          ),
      )}
    </div>
  );
}
