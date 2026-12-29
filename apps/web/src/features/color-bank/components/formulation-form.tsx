import { type PrototypeDetail, formulationInput } from "@color-bank-hub/contracts/prototype";
import { uploadRules } from "@color-bank-hub/contracts/upload";
import { useForm } from "@tanstack/react-form";
import { CameraIcon, PlusIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiError, apiErrorReason } from "@/lib/api-error";
import { uploadFile } from "@/lib/upload";
import { useCompleteFormulation, useSaveFormulation } from "../hooks/prototype-mutations";

const MAX_PHOTOS = 4;
const { types } = uploadRules["prototype-result"];

interface Values {
  /** Uploaded result photos: the key is saved, the URL only shows the picture. */
  photos: { key: string; url: string }[];
  /** Percentages stay text while typing, so "0." is not turned into 0. */
  ingredients: { name: string; percentage: string }[];
  baseType: string;
  resultNotes: string;
}

/** The formulation the API expects, from the form values. */
function toInput(value: Values) {
  return {
    resultPhotoKeys: value.photos.map((photo) => photo.key),
    composition: value.ingredients.map((item) => ({ name: item.name.trim(), percentage: Number(item.percentage) })),
    // Empty clears a base saved earlier.
    baseType: value.baseType.trim() || null,
    resultNotes: value.resultNotes,
  };
}

/** Schema paths of formulationInput, mapped to the form field that shows the error. */
const errorField: Record<string, keyof Values> = {
  resultPhotoKeys: "photos",
  composition: "ingredients",
  baseType: "baseType",
  resultNotes: "resultNotes",
};

/** Formulating stage: result photos, colorants, base and notes. "Save draft" keeps them; "Done Formulating" also finishes. */
export function FormulationForm({ request }: { request: PrototypeDetail }) {
  const save = useSaveFormulation(request.id);
  const complete = useCompleteFormulation(request.id);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  // "Done Formulating" refused by the API because no result photo is saved.
  const [photoRequiredError, setPhotoRequiredError] = useState<string | null>(null);

  const defaultValues: Values = {
    photos: request.resultPhotos,
    ingredients: (request.composition ?? []).map((item) => ({ name: item.name, percentage: String(item.percentage) })),
    baseType: request.baseType ?? "",
    resultNotes: request.resultNotes ?? "",
  };

  const form = useForm({
    defaultValues,
    // Which button submitted: "Done Formulating" also finishes the request.
    onSubmitMeta: { done: false },
    validators: {
      // Shape check in the browser with the same schema the API uses; business rules (a photo before finishing) come back from the API.
      onSubmit: ({ value }) => {
        const result = formulationInput.safeParse(toInput(value));
        if (result.success) return undefined;
        const fields: Partial<Record<keyof Values, string>> = {};
        for (const issue of result.error.issues) {
          const field = errorField[String(issue.path[0])];
          if (field) fields[field] ??= issue.message;
        }
        return { fields };
      },
    },
    onSubmit: async ({ value, meta }) => {
      const input = formulationInput.parse(toInput(value));
      setPhotoRequiredError(null);
      try {
        if (meta.done) await complete.mutateAsync(input);
        else await save.mutateAsync(input);
      } catch (error) {
        // Other errors are shown as a toast by the mutation.
        if (apiErrorReason(error) === "RESULT_REQUIRED") setPhotoRequiredError(apiError(error));
      }
    },
  });

  async function addPhotos(files: FileList | null, current: number) {
    setUploadError(null);
    setIsUploading(true);
    try {
      for (const file of Array.from(files ?? []).slice(0, MAX_PHOTOS - current)) {
        const key = await uploadFile(file, "prototype-result");
        form.setFieldValue("photos", (photos) => [...photos, { key, url: URL.createObjectURL(file) }]);
        setPhotoRequiredError(null);
      }
    } catch (error) {
      setUploadError(apiError(error));
    } finally {
      setIsUploading(false);
    }
  }

  const isBusy = save.isPending || complete.isPending || isUploading;

  return (
    <form
      className="max-w-2xl space-y-5 text-xs"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="photos">
        {(field) => (
          <section className="space-y-2">
            <h3 className="font-medium">Result photos</h3>
            <div className="grid max-w-xl grid-cols-2 gap-2 sm:grid-cols-4">
              {field.state.value.map((photo, index) => (
                <div key={photo.key} className="relative">
                  <img src={photo.url} alt={`Result ${index + 1}`} className="aspect-square w-full rounded-md object-cover" />
                  <button
                    type="button"
                    aria-label={`Remove photo ${index + 1}`}
                    className="absolute top-1 right-1 rounded-full bg-background/90 p-1 text-muted-foreground hover:text-foreground"
                    onClick={() => field.handleChange(field.state.value.filter((item) => item.key !== photo.key))}
                  >
                    <XIcon className="size-3" />
                  </button>
                </div>
              ))}
              {field.state.value.length < MAX_PHOTOS && (
                <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed bg-muted/40 p-2 text-center text-[10px] text-muted-foreground hover:bg-muted">
                  <CameraIcon className="size-5" />
                  {isUploading ? "Uploading…" : "Click to upload real prototype photo"}
                  <input
                    type="file"
                    multiple
                    hidden
                    accept={types.join(",")}
                    disabled={isUploading}
                    onChange={(event) => {
                      void addPhotos(event.target.files, field.state.value.length);
                      event.target.value = "";
                    }}
                  />
                </label>
              )}
            </div>
            {uploadError && <p className="text-destructive">{uploadError}</p>}
            {photoRequiredError && <p className="text-destructive">{photoRequiredError}</p>}
            {field.state.meta.errors[0] && <span className="block text-[11px] font-normal text-destructive">{field.state.meta.errors[0]}</span>}
          </section>
        )}
      </form.Field>

      <section className="space-y-2">
        <h3 className="font-medium">Color composition</h3>
        <form.Field name="ingredients">
          {(field) => {
            const rows = field.state.value;
            const changeRow = (index: number, change: Partial<Values["ingredients"][number]>) =>
              field.handleChange(rows.map((row, at) => (at === index ? { ...row, ...change } : row)));
            return (
              <>
                {rows.map((item, index) => (
                  // Rows have no id; the position is their key.
                  <div key={index} className="flex items-center gap-1.5">
                    <Input
                      aria-label={`Colorant ${index + 1}`}
                      placeholder="Colorant, e.g. Red 7 Lake"
                      value={item.name}
                      onChange={(event) => changeRow(index, { name: event.target.value })}
                    />
                    <Input
                      aria-label={`Percentage ${index + 1}`}
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      className="w-20"
                      placeholder="%"
                      value={item.percentage}
                      onChange={(event) => changeRow(index, { percentage: event.target.value })}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Remove colorant ${index + 1}`}
                      onClick={() => field.handleChange(rows.filter((_, at) => at !== index))}
                    >
                      <XIcon />
                    </Button>
                  </div>
                ))}
                {field.state.meta.errors[0] && <span className="block text-[11px] font-normal text-destructive">{field.state.meta.errors[0]}</span>}
                <Button type="button" variant="outline" size="sm" onClick={() => field.handleChange([...rows, { name: "", percentage: "" }])}>
                  <PlusIcon /> Add ingredient
                </Button>
              </>
            );
          }}
        </form.Field>
      </section>

      <form.Field name="baseType">
        {(field) => (
          <label className="grid gap-2 font-medium">
            Base used (optional)
            <Input
              placeholder="e.g. Emina Jelly Stain"
              value={field.state.value}
              className="font-normal"
              onChange={(event) => field.handleChange(event.target.value)}
            />
            {field.state.meta.errors[0] && <span className="block text-[11px] font-normal text-destructive">{field.state.meta.errors[0]}</span>}
          </label>
        )}
      </form.Field>

      <form.Field name="resultNotes">
        {(field) => (
          <section className="space-y-2">
            <h3 className="font-medium">Notes</h3>
            <Textarea
              rows={3}
              maxLength={20000}
              placeholder="e.g. ΔE match result, texture adjustments, batch trial feedback…"
              value={field.state.value}
              onChange={(event) => field.handleChange(event.target.value)}
            />
            {field.state.meta.errors[0] && <span className="block text-[11px] font-normal text-destructive">{field.state.meta.errors[0]}</span>}
          </section>
        )}
      </form.Field>

      <div className="flex justify-end gap-2">
        <Button type="submit" variant="outline" disabled={isBusy}>
          Save draft
        </Button>
        <Button type="button" disabled={isBusy} onClick={() => void form.handleSubmit({ done: true })}>
          Done Formulating
        </Button>
      </div>
    </form>
  );
}
