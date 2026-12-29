import { cn } from "@/lib/utils";

export function FilterChip({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs transition-colors hover:bg-muted",
        active && "border-primary bg-primary/10 text-accent-foreground hover:bg-primary/10",
      )}
      onClick={onClick}
    >
      {label}
      <span className="text-[10px] text-muted-foreground">{count}</span>
    </button>
  );
}
