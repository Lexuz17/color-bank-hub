import type { PrototypeDetail } from "@color-bank-hub/contracts/prototype";
import { type ReactNode, useState } from "react";
import { ShadeSwatch, StatusBadge } from "@/components/shared/workspace-components";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useCan } from "@/features/auth/hooks/use-can";
import { FormulationForm } from "./formulation-form";
import { RequestActions } from "./request-actions";
import { benchmarkName, requestName, statusLabels, targetName, typeLabels } from "./request-labels";
import { TargetLabelTags, TargetMap } from "./target-map";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-b p-5">
      <h2 className="text-sm font-medium">{title}</h2>
      {children}
    </section>
  );
}

function Photos({ urls, empty }: { urls: string[]; empty: string }) {
  if (urls.length === 0) return <p className="text-muted-foreground">{empty}</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {urls.map((url, index) => (
        <a key={url} href={url} target="_blank" rel="noreferrer">
          <img src={url} alt={`Attachment ${index + 1}`} className="size-28 rounded-md object-cover" />
        </a>
      ))}
    </div>
  );
}

/** The work: next step or result first, then the target. */
export function PrototypeRequestDetail({ request }: { request: PrototypeDetail }) {
  const canProcess = useCan("prototype:process");
  const isFormulating = request.status === "formulating";
  const hasNextStep = request.status === "pending" || (request.status === "approved" && canProcess);

  return (
    <div className="text-xs">
      <header className="flex flex-wrap items-center gap-3 border-b p-5">
        {request.targetHex && <ShadeSwatch hex={request.targetHex} className="size-9" />}
        <div className="min-w-0 flex-1">
          <h1 className="text-sm font-medium">{requestName(request)}</h1>
          <p className="text-muted-foreground">
            {request.formatItemName} • {typeLabels[request.type]}
          </p>
          <p>
            <span className="text-muted-foreground">Color for</span> {targetName(request)}
            {request.benchmark && (
              <>
                <span className="text-muted-foreground"> • Match with</span> {benchmarkName(request.benchmark)}
              </>
            )}
          </p>
        </div>
        <StatusBadge status={statusLabels[request.status]} />
        <Badge variant={request.priority === "high" ? "warning" : "neutral"} className="capitalize">
          {request.priority} priority
        </Badge>
      </header>
      {hasNextStep && (
        <Section title="Next step">
          <div className="max-w-sm">
            <RequestActions request={request} />
          </div>
        </Section>
      )}
      {isFormulating && canProcess && (
        <Section title="Formulation">
          <FormulationForm request={request} />
        </Section>
      )}
      {(request.status === "completed" || (isFormulating && !canProcess)) && <Result request={request} />}
      <Target request={request} />
    </div>
  );
}

function Target({ request }: { request: PrototypeDetail }) {
  const [showScale, setShowScale] = useState(false);
  // The other views always show their numbers.
  const canToggleScale = request.targetMap?.viewMode === "season" || request.targetMap?.viewMode === "color_family";
  return (
    <Section title="Target">
      <div className="flex flex-wrap items-center gap-2">
        {request.targetHex && <code>{request.targetHex}</code>}
        <TargetLabelTags labels={request.targetLabels} />
      </div>
      {request.type === "benchmark_matching" && <Photos urls={request.benchmarkPhotoUrls} empty="No photos of the benchmark" />}
      {request.targetMap && (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="text-muted-foreground">Compared on the map: {request.targetMap.name}</p>
            {canToggleScale && (
              <Label className="flex items-center gap-2 text-[11px] text-muted-foreground">
                scale
                <Switch size="sm" checked={showScale} onCheckedChange={setShowScale} />
              </Label>
            )}
          </div>
          <TargetMap
            className="h-112"
            showScale={showScale}
            shades={request.targetMap.shades}
            viewMode={request.targetMap.viewMode}
            axisX={request.targetMap.axisX}
            axisY={request.targetMap.axisY}
            productFormatItemId={request.productFormatItemId}
            targetHex={request.targetHex}
          />
        </>
      )}
    </Section>
  );
}

function Result({ request }: { request: PrototypeDetail }) {
  const canViewComposition = useCan("shade:viewComposition");
  return (
    <Section title="Result">
      <Photos urls={request.resultPhotos.map((photo) => photo.url)} empty="No result photo yet" />
      {canViewComposition && (
        <>
          <h3 className="font-medium">Color composition</h3>
          {request.composition?.length ? (
            <div className="max-w-md space-y-2">
              {request.composition.map((item) => (
                <div key={item.name} className="grid grid-cols-[1fr_8rem_3rem] items-center gap-2">
                  <span>{item.name}</span>
                  <div className="h-1 rounded bg-muted">
                    <div className="h-full rounded bg-primary" style={{ width: `${Math.max(0, Math.min(100, item.percentage))}%` }} />
                  </div>
                  <span className="text-right tabular-nums">{item.percentage}%</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground">No formula yet.</p>
          )}
        </>
      )}
      {request.baseType && <p>Base used: {request.baseType}</p>}
      <h3 className="font-medium">Notes</h3>
      <p className="whitespace-pre-wrap leading-relaxed">{request.resultNotes || <span className="text-muted-foreground">No notes yet.</span>}</p>
    </Section>
  );
}
