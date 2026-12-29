import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import { brands, shades } from "@color-bank-hub/db";
import { eq } from "drizzle-orm";
import { as, assertRefused, colors, createShade, db, uploadFile, users } from "./helpers.js";

const row = {
  origin: "own",
  brand: "Emina",
  productName: "Sugar Tint",
  subCategoryCode: "TG",
  shadeName: "01 Fig Jam",
  sku: "EM-01",
  hex: colors.coolSummer,
  ingredientsInci: "Aqua, Glycerin",
};
const rhea = { brand: "Dinto", product: "Blur Tint", shade: "Rhea" };
const createRhea = (code = "TG") => createShade({ brand: "Dinto", product: "Blur Tint", name: "Rhea", code });
const reasonsOf = (issues: { reason: string }[]) => issues.map((issue) => issue.reason);

describe("POST /data-input/preview", () => {
  it("accepts a valid row, shows its labels and saves nothing", async () => {
    const { status, data } = await as(users.rnd).post("/data-input/preview", { rows: [row] });
    assert.equal(status, 200);
    assert.equal(data.valid, true);
    assert.equal(data.newBrandCount, 1);
    assert.equal(data.newProductCount, 1);
    assert.equal(data.rows[0].computed.season, "summer");
    assert.equal((await db.select().from(shades)).length, 0);
  });

  it("only warns when the benchmark is of a format that is not normally compared", async () => {
    await createRhea("BP");
    const { data } = await as(users.rnd).post("/data-input/preview", { rows: [{ ...row, benchmarks: [rhea] }] });
    assert.equal(data.valid, true);
    assert.deepEqual(reasonsOf(data.rows[0].warnings), ["BENCHMARK_FORMAT_NOT_ALLOWED"]);
  });

  // Each row breaks one rule. "Old" and OLD-1 are already in the database.
  const badRows: [reason: string, problem: string, change: object][] = [
    ["VALIDATION_ERROR", "an invalid HEX", { hex: "red" }],
    ["UNKNOWN_SUB_CATEGORY", "an unknown sub-category", { subCategoryCode: "XX" }],
    ["BRAND_ORIGIN_MISMATCH", "our brand entered as a competitor", { origin: "external" }],
    ["PRODUCT_FORMAT_MISMATCH", "a product that has another sub-category", { productName: "Jelly Stain", subCategoryCode: "V" }],
    ["DUPLICATE_SHADE", "a shade that is already in the database", { productName: "Jelly Stain", shadeName: "old" }],
    ["DUPLICATE_SKU", "a SKU that is already in the database", { sku: "OLD-1" }],
    ["COMPOSITION_OVER_100", "a composition over 100%", { composition: [60, 50].map((percentage) => ({ name: `Red ${percentage}`, percentage })) }],
    ["DUPLICATE_COLORANT", "the same colorant twice", { composition: ["Red", "red"].map((name) => ({ name, percentage: 10 })) }],
    ["BENCHMARK_NOT_FOUND", "a benchmark that does not exist", { benchmarks: [{ ...rhea, shade: "Unknown" }] }],
    ["BENCHMARK_NOT_FOUND", "a benchmark of our own brand", { benchmarks: [{ brand: "Emina", product: "Jelly Stain", shade: "Old" }] }],
    ["DUPLICATE_BENCHMARK", "the same benchmark twice", { benchmarks: [rhea, rhea] }],
  ];
  for (const [reason, problem, change] of badRows) {
    it(`marks a row with ${problem}`, async () => {
      await createShade({ name: "Old", sku: "OLD-1" });
      await createRhea();
      const { status, data } = await as(users.rnd).post("/data-input/preview", { rows: [{ ...row, ...change }] });
      assert.equal(status, 200);
      assert.equal(data.valid, false);
      assert.deepEqual(reasonsOf(data.rows[0].errors), [reason]);
    });
  }

  it("marks the second of two equal rows in the file", async () => {
    const { data } = await as(users.rnd).post("/data-input/preview", { rows: [row, row] });
    assert.deepEqual(reasonsOf(data.rows[0].errors), []);
    assert.deepEqual(reasonsOf(data.rows[1].errors), ["DUPLICATE_SHADE", "DUPLICATE_SKU"]);
  });
});

describe("POST /data-input/commit", () => {
  it("saves the brand, the product and the classified shade", async () => {
    const { status, data } = await as(users.rnd).post("/data-input/commit", { rows: [row] });
    assert.equal(status, 201);
    assert.deepEqual(data, { imported: 1, createdBrands: 1, createdProducts: 1 });
    const [shade] = await db.select().from(shades);
    assert.equal(shade.undertone, "cool");
    assert.equal(shade.season, "summer");
    assert.equal(shade.createdBy, users.rnd.id);
  });

  it("adds shades to a product that exists", async () => {
    const existing = await createShade({ product: "Sugar Tint", name: "Old" });
    const { data } = await as(users.rnd).post("/data-input/commit", { rows: [row] });
    assert.deepEqual(data, { imported: 1, createdBrands: 0, createdProducts: 0 });
    const [shade] = await db.select().from(shades).where(eq(shades.sku, "EM-01"));
    assert.equal(shade.productId, existing.productId);
  });

  it("links several benchmarks, also one from a later row of the file", async () => {
    await createRhea();
    const later = { origin: "external", brand: "Etude", productName: "Glow Tint", shadeName: "Coral" };
    const { status } = await as(users.rnd).post("/data-input/commit", {
      rows: [
        { ...row, benchmarks: [rhea, { brand: "Etude", product: "Glow Tint", shade: "Coral" }] },
        { ...row, ...later, sku: undefined },
      ],
    });
    assert.equal(status, 201);
    const [shade] = await db.select().from(shades).where(eq(shades.sku, "EM-01"));
    const { data } = await as(users.rnd).get(`/shades/${shade.id}`);
    assert.deepEqual(
      data.benchmarkedTo.map((benchmark: { name: string }) => benchmark.name),
      ["Rhea", "Coral"],
    );
  });

  it("saves an uploaded photo", async () => {
    const lipPhotoKey = uploadFile("shade-photo");
    const { status } = await as(users.rnd).post("/data-input/commit", { rows: [{ ...row, lipPhotoKey }] });
    assert.equal(status, 201);
    const [shade] = await db.select().from(shades);
    assert.equal(shade.lipPhotoKey, lipPhotoKey);
  });

  it("saves nothing when one row is wrong", async () => {
    const result = await as(users.rnd).post("/data-input/commit", { rows: [row, { ...row, shadeName: "02", sku: "EM-02", hex: "red" }] });
    assertRefused(result, 422, "IMPORT_INVALID");
    assert.equal((await db.select().from(shades)).length, 0);
    assert.equal((await db.select().from(brands)).length, 0);
  });

  it("saves nothing when the photo was never uploaded", async () => {
    const result = await as(users.rnd).post("/data-input/commit", { rows: [{ ...row, lipPhotoKey: "shade-photo/2026/12/missing.jpg" }] });
    assertRefused(result, 422, "UPLOAD_NOT_FOUND");
    assert.equal((await db.select().from(shades)).length, 0);
  });
});

describe("PATCH /data-input/shades/:id", () => {
  it("calculates the numbers and labels again for a new HEX", async () => {
    const shade = await createShade({ hex: colors.coolSummer });
    const { status, data } = await as(users.rnd).patch(`/data-input/shades/${shade.id}`, { hex: colors.warmAutumn });
    assert.equal(status, 200);
    assert.equal(data.undertone, "warm");
    assert.equal(data.season, "autumn");
    assert.notEqual(data.hslH, shade.hslH);
  });

  it("clears a field with null and keeps the fields that are not sent", async () => {
    const shade = await createShade({ sku: "EM-01", name: "Rose" });
    const { data } = await as(users.rnd).patch(`/data-input/shades/${shade.id}`, { sku: null });
    assert.equal(data.sku, null);
    assert.equal(data.name, "Rose");
    assert.equal(data.season, "summer");
  });

  it("accepts the shade's own name and SKU", async () => {
    const shade = await createShade({ sku: "EM-01", name: "Rose" });
    const { status } = await as(users.rnd).patch(`/data-input/shades/${shade.id}`, { sku: "EM-01", name: "Rose" });
    assert.equal(status, 200);
  });

  it("replaces the list of benchmarks", async () => {
    const shade = await createShade();
    await createRhea();
    await createShade({ brand: "Etude", product: "Glow Tint", name: "Coral" });
    const edit = (benchmarks: object[]) => as(users.rnd).patch(`/data-input/shades/${shade.id}`, { benchmarks });
    await edit([rhea]);
    const { data } = await edit([{ brand: "Etude", product: "Glow Tint", shade: "Coral" }]);
    assert.deepEqual(
      data.benchmarkedTo.map((benchmark: { name: string }) => benchmark.name),
      ["Coral"],
    );
  });

  it("refuses the name of another shade of the product", async () => {
    await createShade({ name: "Mocha" });
    const shade = await createShade({ name: "Rose" });
    assertRefused(await as(users.rnd).patch(`/data-input/shades/${shade.id}`, { name: "mocha" }), 409, "DUPLICATE_SHADE");
  });

  it("refuses the SKU of another shade", async () => {
    await createShade({ name: "Mocha", sku: "EM-02" });
    const shade = await createShade({ name: "Rose" });
    assertRefused(await as(users.rnd).patch(`/data-input/shades/${shade.id}`, { sku: "EM-02" }), 409, "DUPLICATE_SKU");
  });

  it("refuses a composition or benchmarks on a competitor shade", async () => {
    const competitor = await createRhea();
    await createShade({ brand: "Etude", product: "Glow Tint", name: "Coral" });
    const edit = (body: object) => as(users.rnd).patch(`/data-input/shades/${competitor.id}`, body);
    assertRefused(await edit({ composition: [{ name: "Red", percentage: 10 }] }), 422, "EXTERNAL_COMPOSITION");
    assertRefused(await edit({ benchmarks: [{ brand: "Etude", product: "Glow Tint", shade: "Coral" }] }), 422, "BENCHMARK_DIRECTION");
  });

  it("refuses a benchmark of our own brand", async () => {
    await createShade({ name: "Mocha" });
    const shade = await createShade({ name: "Rose" });
    const benchmarks = [{ brand: "Emina", product: "Jelly Stain", shade: "Mocha" }];
    assertRefused(await as(users.rnd).patch(`/data-input/shades/${shade.id}`, { benchmarks }), 422, "BENCHMARK_NOT_FOUND");
  });

  it("refuses an unknown shade", async () => {
    assertRefused(await as(users.rnd).patch(`/data-input/shades/${randomUUID()}`, { name: "Rose" }), 404, "SHADE_NOT_FOUND");
  });
});
