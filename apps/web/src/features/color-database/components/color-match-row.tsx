import { colorGap, colorMetrics } from "@color-bank-hub/contracts/color";
import type { ReactNode } from "react";
import { ShadeSwatch } from "@/components/shared/workspace-components";

interface Props {
  targetHex: string;
  hex: string;
  title: string;
  subtitle: string;
  /** Before the swatch, e.g. a checkbox. */
  leading?: ReactNode;
  action: ReactNode;
  /** Under the row, when it is open. */
  children?: ReactNode;
}

/** "ΔH 3.6° · ΔL 1.6 · ΔC 4.0": hue, lightness and chroma apart from the target. */
function gapText(targetHex: string, hex: string) {
  const gap = colorGap(colorMetrics(targetHex), colorMetrics(hex));
  return `ΔH ${gap.hue.toFixed(1)}° · ΔL ${gap.lightness.toFixed(1)} · ΔC ${gap.chroma.toFixed(1)}`;
}

/** One result of Find by color: a shade or a prototype. */
export function ColorMatchRow({ targetHex, hex, title, subtitle, leading, action, children }: Props) {
  return (
    <li className="border-b last:border-b-0">
      <div className="flex items-center gap-3 px-3 py-2">
        <span className="flex w-4 shrink-0 justify-center">{leading}</span>
        <ShadeSwatch hex={hex} className="size-7" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium">{title}</p>
          <p className="truncate text-[11px] text-muted-foreground">{subtitle}</p>
        </div>
        <span className="hidden shrink-0 text-[11px] text-muted-foreground tabular-nums sm:block">{gapText(targetHex, hex)}</span>
        {action}
      </div>
      {children}
    </li>
  );
}
