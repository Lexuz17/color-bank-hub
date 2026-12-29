import { mappingInput } from "@color-bank-hub/contracts/mapping";
import { useForm } from "@tanstack/react-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const nameAndNotes = mappingInput.pick({ name: true, notes: true });

interface Props {
  initialName: string;
  initialNotes: string;
  saving: boolean;
  onSave: (name: string, notes: string) => void;
  onClose: () => void;
}

export function SaveMappingDialog({ initialName, initialNotes, saving, onSave, onClose }: Props) {
  const form = useForm({
    defaultValues: { name: initialName, notes: initialNotes },
    validators: { onSubmit: nameAndNotes },
    onSubmit: ({ value }) => {
      const { name, notes } = nameAndNotes.parse(value);
      onSave(name, notes);
    },
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Save mapping</DialogTitle>
          <DialogDescription>Check the name and add a note. Both show in My Mappings.</DialogDescription>
        </DialogHeader>
        <form
          id="save-mapping-form"
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <form.Field name="name">
            {(field) => (
              <label className="block space-y-1.5 text-xs">
                Name
                <Input
                  autoFocus
                  maxLength={255}
                  aria-invalid={field.state.meta.errors.length > 0}
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                />
                {field.state.meta.errors[0] && <span className="text-[11px] text-destructive">{field.state.meta.errors[0]?.message}</span>}
              </label>
            )}
          </form.Field>
          <form.Field name="notes">
            {(field) => (
              <label className="block space-y-1.5 text-xs">
                Notes
                <Textarea
                  rows={4}
                  maxLength={300}
                  placeholder="What is this mapping for?"
                  aria-invalid={field.state.meta.errors.length > 0}
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                />
                <span className="flex justify-between gap-2 text-[11px]">
                  <span className="text-destructive">{field.state.meta.errors[0]?.message}</span>
                  <span className="text-[10px] text-muted-foreground">{field.state.value.length}/300</span>
                </span>
              </label>
            )}
          </form.Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="save-mapping-form" disabled={saving}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
