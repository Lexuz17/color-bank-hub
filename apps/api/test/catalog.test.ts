import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { as, createShade, formatIds, itemIds, users } from "./helpers.js";

describe("GET /brands, /products and /product-formats", () => {
  it("lists brands and products for every role", async () => {
    await createShade({ brand: "Emina", product: "Jelly Stain" });
    await createShade({ brand: "Dinto", product: "Blur Tint" });
    for (const user of [users.admin, users.rnd, users.pid, users.tsi]) {
      const brands = await as(user).get("/brands");
      const products = await as(user).get("/products");
      assert.deepEqual(brands.data.map((brand: { name: string; isOwn: boolean }) => [brand.name, brand.isOwn]).sort(), [
        ["Dinto", false],
        ["Emina", true],
      ]);
      assert.equal(products.data.length, 2);
    }
  });

  it("counts the shades of each format and sub-category", async () => {
    await createShade({ code: "TG", name: "One" });
    await createShade({ code: "TG", name: "Two" });
    await createShade({ code: "TM", product: "Velvet Tint" });
    const { data } = await as(users.pid).get("/product-formats");
    const lipTint = data.find((format: { id: number }) => format.id === formatIds["Lip Tint"]);
    assert.equal(lipTint.count, 3);
    assert.equal(lipTint.items.find((item: { id: number }) => item.id === itemIds.TG).count, 2);
  });
});
