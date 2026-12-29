import type { ReactNode } from "react";

export function SidebarSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b pb-1">
      <h2 className="border-b bg-muted/60 px-4 py-2 text-[10px] font-medium tracking-wide text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

export function SidebarRow({ label, count, active, onClick }: { label: string; count?: number; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-current={active ? "true" : undefined}
      onClick={onClick}
      className="flex w-full items-center gap-2 border-l-2 border-transparent py-2 pr-3 pl-4 text-left hover:bg-muted aria-current:border-primary aria-current:bg-accent aria-current:font-medium aria-current:text-accent-foreground"
    >
      <span className="mx-1 size-1 shrink-0 rounded-full bg-chart-2" />
      <span className="truncate">{label}</span>
      {count !== undefined && <span className="ml-auto rounded-full bg-muted px-1.5 text-[10px] font-normal text-muted-foreground">{count}</span>}
    </button>
  );
}
