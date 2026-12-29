import type { BenchmarkNames } from "@color-bank-hub/contracts/shade";
import { Button } from "@/components/ui/button";
import { BenchmarkRow } from "./benchmark-row";

const emptyBenchmark: BenchmarkNames = { brand: "", product: "", shade: "" };

interface Props {
  value: BenchmarkNames[];
  onChange: (value: BenchmarkNames[]) => void;
  error?: string;
}

export function BenchmarkList({ value, onChange, error }: Props) {
  const rows = value.length > 0 ? value : [emptyBenchmark];

  const removeRow = (index: number) => onChange(rows.filter((_, other) => other !== index));

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium">Benchmark reference</p>
      {rows.map((benchmark, index) => (
        <BenchmarkRow
          key={index}
          index={index}
          value={benchmark}
          onChange={(next) => onChange(rows.map((row, other) => (other === index ? next : row)))}
          onRemove={rows.length === 1 && !benchmark.brand ? undefined : () => removeRow(index)}
        />
      ))}
      {error && <p className="text-[11px] text-destructive">{error}</p>}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...rows, emptyBenchmark])}>
        + Add benchmark
      </Button>
    </div>
  );
}
