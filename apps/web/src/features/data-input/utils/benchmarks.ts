const readNames = (text = "") =>
  text
    .split(/[;\n]/)
    .map((name) => name.trim())
    .filter(Boolean);

export function readBenchmarks(brandText?: string, productText?: string, shadeText?: string) {
  const brands = readNames(brandText);
  const products = readNames(productText);
  const shades = readNames(shadeText);
  if (brands.length !== products.length || brands.length !== shades.length) return undefined;
  return brands.map((brand, index) => ({ brand, product: products[index], shade: shades[index] }));
}
