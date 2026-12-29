import { useShade } from "@/api/shades/shade-queries";
import { ApiError } from "@/components/shared/request-feedback";
import { useCan } from "@/features/auth/hooks/use-can";

/** Colorants and ingredients of a shade: where a new formula can start. */
export function ShadeRecipe({ shadeId }: { shadeId: string }) {
  const canViewComposition = useCan("shade:viewComposition");
  const shade = useShade(shadeId);

  if (shade.isPending) return <p className="px-3 pb-3 pl-10 text-[11px] text-muted-foreground">Loading…</p>;
  if (shade.isError) return <ApiError error={shade.error} retry={() => void shade.refetch()} />;

  const { brand, composition, ingredientsInci } = shade.data;
  return (
    <div className="space-y-2 px-3 pb-3 pl-10 text-[11px]">
      {brand.isOwn && canViewComposition && (
        <div>
          <p className="text-muted-foreground">Color composition</p>
          <p>{composition?.length ? composition.map((item) => `${item.name} ${item.percentage}%`).join(", ") : "Not filled in yet."}</p>
        </div>
      )}
      <div>
        <p className="text-muted-foreground">Ingredients</p>
        <p>{ingredientsInci || "Not filled in yet."}</p>
      </div>
    </div>
  );
}
