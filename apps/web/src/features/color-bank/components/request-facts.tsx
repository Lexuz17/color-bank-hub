import type { PrototypeRequest } from "@color-bank-hub/contracts/prototype";
import type { ReactNode } from "react";
import { formatDate } from "@/lib/date";
import { benchmarkName, personName } from "./request-labels";
import { RequestWorkflow } from "./request-workflow";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2 border-b p-4">
      <h2 className="text-[10px] font-medium tracking-wide text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

/** Side panel of the request page: what was asked, by whom, and how far it is. */
export function RequestFacts({ request }: { request: PrototypeRequest }) {
  return (
    <div className="text-[11px]">
      <Section title="REQUEST INFO">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
          <dt className="text-muted-foreground">Requested by</dt>
          <dd className="text-right">{personName(request.requester)}</dd>
          <dt className="text-muted-foreground">Date</dt>
          <dd className="text-right">{formatDate(request.createdAt)}</dd>
          <dt className="text-muted-foreground">Target brand</dt>
          <dd className="text-right">{request.brandNameNew}</dd>
          <dt className="text-muted-foreground">Target product</dt>
          <dd className="text-right">{request.productNameNew}</dd>
          {request.benchmark && (
            <>
              <dt className="text-muted-foreground">Benchmark</dt>
              <dd className="text-right">{benchmarkName(request.benchmark)}</dd>
            </>
          )}
        </dl>
      </Section>
      {request.description && (
        <Section title="REQUEST NOTES">
          <p className="whitespace-pre-wrap leading-relaxed">{request.description}</p>
        </Section>
      )}
      <Section title="WORKFLOW STATUS">
        <RequestWorkflow request={request} />
      </Section>
    </div>
  );
}
