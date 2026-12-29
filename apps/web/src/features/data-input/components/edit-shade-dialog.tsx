import { useShade } from "@/api/shades/shade-queries";
import { ApiError } from "@/components/shared/request-feedback";
import { LoadingState } from "@/components/shared/workspace-components";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EditShadeForm } from "./edit-shade-form";

interface Props {
  shadeId: string;
  onClose: () => void;
}

export function EditShadeDialog({ shadeId, onClose }: Props) {
  // The list has no composition, so the form needs the full shade.
  const shade = useShade(shadeId);
  // A cached shade may be older than the last edit: wait for the fresh one, the form reads it only once.
  // Not isFetching: the refetch after a save would unmount the form before it can close the dialog.
  const isReady = shade.data && shade.isFetchedAfterMount;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit shade</DialogTitle>
          <DialogDescription>
            {shade.data ? `${shade.data.brand.name} - ${shade.data.product.name} • ${shade.data.formatItem.name}` : "Loading…"}
          </DialogDescription>
        </DialogHeader>
        {shade.isError ? (
          <ApiError error={shade.error} retry={() => void shade.refetch()} />
        ) : isReady ? (
          <EditShadeForm shade={shade.data} onClose={onClose} />
        ) : (
          <LoadingState label="Loading shade…" />
        )}
      </DialogContent>
    </Dialog>
  );
}
