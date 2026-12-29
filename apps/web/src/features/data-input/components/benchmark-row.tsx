import type { BenchmarkNames } from "@color-bank-hub/contracts/shade";
import { X } from "lucide-react";
import { useBrands } from "@/api/brands/brand-queries";
import { useProducts } from "@/api/products/product-queries";
import { useShades } from "@/api/shades/shade-queries";
import { SearchSelect } from "@/components/shared/search-select";
import { Button } from "@/components/ui/button";

interface Props {
  index: number;
  value: BenchmarkNames;
  onChange: (value: BenchmarkNames) => void;
  onRemove?: () => void;
}

const toOption = (name: string): [string, string] => [name, name];

export function BenchmarkRow({ index, value, onChange, onRemove }: Props) {
  const brands = useBrands();
  const products = useProducts();
  const externalBrands = (brands.data ?? []).filter((brand) => !brand.isOwn);
  const brand = externalBrands.find((item) => item.name === value.brand);
  const brandProducts = (products.data ?? []).filter((item) => item.brandId === brand?.id);
  const product = brandProducts.find((item) => item.name === value.product);
  const shades = useShades({ productId: product?.id, pageSize: 100 }, !!product);
  const productShades = product && !shades.isPlaceholderData ? (shades.data?.items ?? []) : [];

  const id = `benchmark-${index}`;
  return (
    <div className="flex items-end gap-2">
      <div className="grid flex-1 gap-2 sm:grid-cols-3">
        <div className="grid gap-1.5 text-xs font-medium">
          <label htmlFor={`${id}-brand`}>Brand</label>
          <SearchSelect
            id={`${id}-brand`}
            value={value.brand || null}
            placeholder="Select brand"
            options={externalBrands.map((item) => toOption(item.name))}
            className="h-8"
            onChange={(name) => onChange({ brand: name, product: "", shade: "" })}
          />
        </div>
        <div className="grid gap-1.5 text-xs font-medium">
          <label htmlFor={`${id}-product`}>Product</label>
          <SearchSelect
            id={`${id}-product`}
            value={value.product || null}
            placeholder="Select product"
            options={brandProducts.map((item) => toOption(item.name))}
            disabled={!brand}
            className="h-8"
            onChange={(name) => onChange({ ...value, product: name, shade: "" })}
          />
        </div>
        <div className="grid gap-1.5 text-xs font-medium">
          <label htmlFor={`${id}-shade`}>Shade</label>
          <SearchSelect
            id={`${id}-shade`}
            value={value.shade || null}
            placeholder="Select shade"
            options={productShades.map((item) => [item.name, item.name, item.hex])}
            disabled={!product}
            className="h-8"
            onChange={(name) => onChange({ ...value, shade: name })}
          />
        </div>
      </div>
      {onRemove && (
        <Button type="button" variant="ghost" size="icon" aria-label={`Remove benchmark ${index + 1}`} onClick={onRemove}>
          <X />
        </Button>
      )}
    </div>
  );
}
