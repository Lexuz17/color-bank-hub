import { colorGap, colorMetrics } from "@color-bank-hub/contracts/color";
import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { useNearestPrototypes, useNearestShades } from "@/api/color-match/color-match-queries";
import { ApiError } from "@/components/shared/request-feedback";
import { ShadeSwatch, StatusBadge } from "@/components/shared/workspace-components";
import { Badge } from "@/components/ui/badge";
import { useCan } from "@/features/auth/hooks/use-can";
import { statusLabels } from "./request-labels";

// shortcut: our guess of "close enough to reuse", replace with R&D's numbers.
const CLOSE = { hue: 10, lightness: 5, chroma: 10 };

function isClose(targetHex: string, hex: string) {
  const target = colorMetrics(targetHex);
  const gap = colorGap(target, colorMetrics(hex));
  // Near-gray colors have no meaningful hue.
  const isGrayish = target.lchC < 10;
  return (isGrayish || gap.hue <= CLOSE.hue) && gap.lightness <= CLOSE.lightness && gap.chroma <= CLOSE.chroma;
}

function titleOf(existing: number, inProgress: number) {
  const count = existing + inProgress;
  const colors = count === 1 ? "1 similar color" : `${count} similar colors`;
  if (inProgress === 0) return `${colors} already ${count === 1 ? "exists" : "exist"}`;
  if (existing === 0) return `${colors} ${count === 1 ? "is" : "are"} in progress`;
  return `${colors} already exist or are in progress`;
}

interface Props {
  targetHex: string;
  productFormatItemId: number;
}

/** Colors we already have, or are making, near the target, so the same color is not made twice. Only informs: the request can still be sent. */
export function SimilarColors({ targetHex, productFormatItemId }: Props) {
  const canSeeAllPrototypes = useCan("prototype:process");
  const params = { hex: targetHex, productFormatItemId };
  const prototypes = useNearestPrototypes({ ...params, stage: "all" }, true);
  const shades = useNearestShades(params, true);
  const error = prototypes.error ?? shades.error;

  if (error) return <ApiError error={error} />;
  if (!prototypes.data || !shades.data) return <p className="text-[11px] text-muted-foreground">Checking for similar colors…</p>;

  const closePrototypes = prototypes.data.filter((prototype) => isClose(targetHex, prototype.targetHex));
  const closeShades = shades.data.own.filter((shade) => isClose(targetHex, shade.hex));
  const inProgress = closePrototypes.filter((prototype) => prototype.status !== "completed").length;
  const existing = closePrototypes.length - inProgress + closeShades.length;

  if (existing + inProgress === 0) {
    return (
      <p className="text-[11px] text-muted-foreground">
        No similar color yet among our shades and {canSeeAllPrototypes ? "prototype requests" : "your prototype requests"} in this format.
      </p>
    );
  }

  return (
    <section className="space-y-2 rounded-md border border-warning-foreground/30 bg-warning p-3 text-[11px] text-warning-foreground">
      <div>
        <h4 className="font-medium">{titleOf(existing, inProgress)}</h4>
        <p>Check if one of them can be used. You can still send the request.</p>
      </div>
      <ul className="space-y-1.5">
        {closePrototypes.map((prototype) => (
          <li key={prototype.id} className="flex items-center gap-2">
            <ShadeSwatch hex={prototype.targetHex} className="size-5" />
            {/* A new tab, so the form keeps what was typed. */}
            <Link
              to="/color-bank/$requestId"
              params={{ requestId: prototype.id }}
              target="_blank"
              className="inline-flex min-w-0 items-center gap-1 underline underline-offset-2"
            >
              <span className="truncate">
                {prototype.autoName ?? "Awaiting approval"} (prototype for {prototype.brandNameNew} - {prototype.productNameNew})
              </span>
              <ExternalLink className="size-3 shrink-0" />
            </Link>
            <span className="ml-auto shrink-0">
              <StatusBadge status={statusLabels[prototype.status]} />
            </span>
          </li>
        ))}
        {closeShades.map((shade) => (
          <li key={shade.id} className="flex items-center gap-2">
            <ShadeSwatch hex={shade.hex} className="size-5" />
            <span className="truncate">
              {shade.brand.name} - {shade.product.name} - {shade.name}
            </span>
            <Badge variant="neutral" className="ml-auto shrink-0">
              Our shade
            </Badge>
          </li>
        ))}
      </ul>
    </section>
  );
}
