import { classifyColor } from "@color-bank-hub/contracts/color-classification";
import { type Shade, shadePatch } from "@color-bank-hub/contracts/shade";
import { useForm, useStore } from "@tanstack/react-form";
import { useState } from "react";
import { toast } from "sonner";
import { useActiveConfig } from "@/api/classification-configs/classification-config-queries";
import { ImageUpload, ShadeSwatch } from "@/components/shared/workspace-components";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiError, apiErrorReason } from "@/lib/api-error";
import { uploadFile } from "@/lib/upload";
import { useEditShade } from "../hooks/data-input-mutations";
import { readComposition, writeComposition } from "../utils/composition";
import { BenchmarkList } from "./benchmark-list";

/** undefined = keep the stored photo, null = remove it. */
type PhotoChange = File | null | undefined;

const isHex = (value: string) => /^#[\da-fA-F]{6}$/.test(value);

/** Where a rule only the API knows shows its message. */
const fieldOfReason: Record<string, string> = {
  DUPLICATE_SHADE: "name",
  DUPLICATE_SKU: "sku",
  DUPLICATE_COLORANT: "composition",
  BENCHMARK_NOT_FOUND: "benchmarks",
  DUPLICATE_BENCHMARK: "benchmarks",
};

function defaultValuesOf(shade: Shade) {
  return {
    name: shade.name,
    sku: shade.sku ?? "",
    hex: shade.hex,
    ingredientsInci: shade.ingredientsInci ?? "",
    mayContain: shade.mayContain ?? "",
    composition: writeComposition(shade.composition ?? []),
    benchmarks: (shade.benchmarkedTo ?? []).map(({ brand, product, name }) => ({ brand, product, shade: name })),
  };
}
type Values = ReturnType<typeof defaultValuesOf>;
type TextFieldName = Exclude<keyof Values, "benchmarks">;

export function EditShadeForm({ shade, onClose }: { shade: Shade; onClose: () => void }) {
  const edit = useEditShade();
  const config = useActiveConfig(shade.formatItem.id);
  const [lipPhoto, setLipPhoto] = useState<PhotoChange>();
  const [swatchPhoto, setSwatchPhoto] = useState<PhotoChange>();
  const [isUploading, setIsUploading] = useState(false);
  const isOwn = shade.brand.isOwn;
  const isSaving = isUploading || edit.isPending;

  /** The fields the API expects, before the photos are uploaded. An empty text box clears the field. */
  function toPatch(value: Values) {
    return {
      name: value.name.trim(),
      sku: value.sku.trim() || null,
      hex: value.hex.trim(),
      ingredientsInci: value.ingredientsInci.trim(),
      mayContain: value.mayContain.trim() || null,
      // Own shades only: the API refuses both for a competitor.
      ...(isOwn && {
        composition: readComposition(value.composition),
        benchmarks: value.benchmarks.filter((benchmark) => benchmark.brand),
      }),
    };
  }

  const form = useForm({
    defaultValues: defaultValuesOf(shade),
    validators: {
      onSubmit: ({ value }) => {
        const fields: Record<string, string> = {};
        if (isOwn && !readComposition(value.composition)) fields.composition = "Write it as name: percent; name: percent";
        if (value.benchmarks.some((benchmark) => benchmark.brand && !benchmark.shade))
          fields.benchmarks = "Select a product and a shade for every benchmark";
        const result = shadePatch.safeParse(toPatch(value));
        if (!result.success) for (const issue of result.error.issues) fields[String(issue.path[0])] ??= issue.message;
        return Object.keys(fields).length > 0 ? { fields } : undefined;
      },
    },
    onSubmit: async ({ value }) => {
      setIsUploading(true);
      let photos: { lipPhotoKey?: string | null; swatchPhotoKey?: string | null };
      try {
        const [lipPhotoKey, swatchPhotoKey] = await Promise.all([
          lipPhoto ? uploadFile(lipPhoto, "shade-photo") : lipPhoto,
          swatchPhoto ? uploadFile(swatchPhoto, "shade-photo") : swatchPhoto,
        ]);
        photos = { lipPhotoKey, swatchPhotoKey };
      } catch (error) {
        toast.error(apiError(error));
        return;
      } finally {
        setIsUploading(false);
      }
      edit.mutate({ id: shade.id, data: { ...toPatch(value), ...photos } }, { onSuccess: onClose });
    },
  });

  const hex = useStore(form.store, (state) => state.values.hex.trim());
  const labels = config.data && isHex(hex) ? classifyColor(hex, config.data) : null;
  const labelText = labels && [labels.undertone, labels.season, labels.colorFamily, labels.valueClass, labels.chromaClass].filter(Boolean).join(", ");

  const apiField = fieldOfReason[apiErrorReason(edit.error) ?? ""];
  const messageOf = (name: string, errors: unknown[]) => {
    if (errors[0]) return String(errors[0]);
    return apiField === name ? apiError(edit.error) : undefined;
  };

  const text = (name: TextFieldName, label: string, options: { required?: boolean; long?: boolean; placeholder?: string } = {}) => (
    <form.Field name={name}>
      {(field) => {
        const message = messageOf(name, field.state.meta.errors);
        const inputProps = {
          id: `edit-${name}`,
          value: field.state.value,
          placeholder: options.placeholder,
          "aria-invalid": !!message,
          onChange: (event: { target: { value: string } }) => field.handleChange(event.target.value),
        };
        return (
          <div className="grid content-start gap-1.5 text-xs font-medium">
            <label htmlFor={`edit-${name}`}>
              {label}
              {options.required && <span className="text-destructive"> *</span>}
            </label>
            {options.long ? <Textarea rows={3} maxLength={20000} {...inputProps} /> : <Input maxLength={255} {...inputProps} />}
            {message && <span className="text-[11px] font-normal text-destructive">{message}</span>}
          </div>
        );
      }}
    </form.Field>
  );

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        {text("name", "Shade name", { required: true })}
        {text("sku", "SKU")}
        {text("hex", "HEX code", { required: true, placeholder: "e.g. #fc8477" })}
      </div>
      {labelText && (
        <p className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <ShadeSwatch hex={hex} className="size-4" />
          <span>
            Classified as <span className="text-foreground capitalize">{labelText}</span>. Follows the HEX code when you save.
          </span>
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <ImageUpload label="Photo on lips" currentUrl={shade.lipPhotoUrl} onFileChange={setLipPhoto} />
        <ImageUpload label="Photo of swatch" currentUrl={shade.swatchPhotoUrl} onFileChange={setSwatchPhoto} />
      </div>

      {text("ingredientsInci", "Full ingredients", { required: true, long: true })}
      {text("mayContain", "May contain", { long: true })}

      {isOwn && (
        <>
          {text("composition", "Color composition", { long: true, placeholder: "e.g. Red 7008: 29.7; Orange 205: 23.7" })}
          <form.Field name="benchmarks">
            {(field) => (
              <BenchmarkList value={field.state.value} onChange={field.handleChange} error={messageOf("benchmarks", field.state.meta.errors)} />
            )}
          </form.Field>
        </>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" disabled={isSaving} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving…" : "Save changes"}
        </Button>
      </DialogFooter>
    </form>
  );
}
