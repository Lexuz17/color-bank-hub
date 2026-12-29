import type { DataInputIssue, DataInputPreviewRow } from "@color-bank-hub/contracts/data-input";
import { ShadeSwatch, StatusBadge } from "@/components/shared/workspace-components";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { TableColumnHeader } from "@/components/shared/table-column-header";
import { useProductFormats } from "@/api/product-formats/product-format-queries";
import { columns, type TemplateRow } from "../utils/read-template";

interface Props {
  rows: TemplateRow[];
  preview?: DataInputPreviewRow[];
  errors: DataInputIssue[][];
}

const labelVariants = ["warm", "neutral", "cool", "spring", "summer", "autumn", "winter"] as const;
type LabelVariant = (typeof labelVariants)[number];
const isLabelVariant = (value: string | null | undefined): value is LabelVariant => labelVariants.includes(value as LabelVariant);

// The column names of the template, so an error points at the column to fix.
const fieldLabels: Record<string, string> = {
  ...columns,
  subCategoryCode: "Sub-category",
  benchmarks: "Benchmark",
  lipPhotoFile: columns.lipPhoto,
  swatchPhotoFile: columns.swatchPhoto,
};
// A path may point inside a list, e.g. composition.0.name.
const fieldLabel = (path: string) => fieldLabels[path.split(".")[0]] ?? path;

export function PreviewTable({ rows, preview, errors: errorsByRow, onlyErrors }: Props & { onlyErrors: boolean }) {
  const formats = useProductFormats();
  // An unknown code stays as typed, so the user can find it in the file.
  const subCategoryName = (code: string) =>
    formats.data?.flatMap((format) => format.items).find((item) => item.code === code.toUpperCase())?.name ?? code;
  const shown = rows.map((row, index) => ({ row, index })).filter(({ index }) => !onlyErrors || errorsByRow[index].length > 0);

  return (
    <div className="max-h-96 overflow-auto rounded-md border">
      <Table>
        <TableHeader className="sticky top-0 bg-card">
          <TableRow>
            <TableColumnHeader className="w-12" label="Row" />
            <TableColumnHeader label="Brand" />
            <TableColumnHeader label="Product" />
            <TableColumnHeader label="Shade" />
            <TableColumnHeader label="Sub-category" />
            <TableColumnHeader label="Calculated colors" />
            <TableColumnHeader label="Result" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.map(({ row, index }) => {
            const checked = preview?.[index];
            const errors = errorsByRow[index];
            const warnings = checked?.warnings ?? [];
            const computed = checked?.computed;
            return (
              <TableRow key={index} className="align-top text-xs">
                <TableCell className="text-muted-foreground">{index + 1}</TableCell>
                <TableCell>
                  {row.display.brand}
                  {computed?.isNewBrand && (
                    <Badge variant="info" className="ml-1.5">
                      New
                    </Badge>
                  )}
                </TableCell>
                <TableCell>
                  {row.display.productName}
                  {computed?.isNewProduct && (
                    <Badge variant="info" className="ml-1.5">
                      New
                    </Badge>
                  )}
                </TableCell>
                <TableCell>
                  <span className="flex items-center gap-2">
                    {/^#[\da-f]{6}$/i.test(row.display.hex) && <ShadeSwatch hex={row.display.hex} />}
                    {row.display.shadeName}
                  </span>
                </TableCell>
                <TableCell>{subCategoryName(row.display.subCategoryCode)}</TableCell>
                <TableCell>
                  <span className="flex flex-wrap gap-1">
                    {computed?.colorFamily && <Badge variant="secondary">{computed.colorFamily}</Badge>}
                    {isLabelVariant(computed?.undertone) && <StatusBadge status={computed.undertone} />}
                    {isLabelVariant(computed?.season) && <StatusBadge status={computed.season} />}
                  </span>
                </TableCell>
                <TableCell className="space-y-0.5">
                  {checked && errors.length === 0 && <Badge variant="success">Valid</Badge>}
                  {errors.map((error) => (
                    <p key={`${error.path}-${error.reason}-${error.message}`} className="text-destructive">
                      {error.path ? `${fieldLabel(error.path)}: ` : ""}
                      {error.message}
                    </p>
                  ))}
                  {warnings.map((warning) => (
                    <p key={`${warning.path}-${warning.reason}-${warning.message}`} className="text-warning-foreground">
                      {warning.message}
                    </p>
                  ))}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
