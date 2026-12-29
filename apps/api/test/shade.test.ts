import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import { shadeBenchmarks } from "@color-bank-hub/db";
import { as, assertRefused, colors, createShade, db, itemIds, users } from "./helpers.js";

const composition = [{ name: "Red 7 Lake", percentage: 20 }];
const namesOf = (shades: { name: string }[]) => shades.map((shade) => shade.name);

describe("GET /shades", () => {
  it("returns one page and the total", async () => {
    for (const name of ["A", "B", "C"]) await createShade({ name });
    const { status, data } = await as(users.pid).get("/shades?pageSize=2&page=2");
    assert.equal(status, 200);
    assert.deepEqual(namesOf(data.items), ["C"]);
    assert.equal(data.pagination.total, 3);
  });

  it("combines the filters", async () => {
    await createShade({ name: "Own summer" });
    await createShade({ name: "Own autumn", hex: colors.warmAutumn });
    await createShade({ brand: "Dinto", product: "Blur Tint", name: "Competitor summer" });
    const { data } = await as(users.pid).get("/shades?origin=own&seasons=summer");
    assert.deepEqual(namesOf(data.items), ["Own summer"]);
  });

  it("finds words that are in different columns", async () => {
    await createShade({ name: "Rose" });
    await createShade({ name: "Mocha" });
    await createShade({ brand: "Dinto", product: "Blur Tint", name: "Rose" });
    const { data } = await as(users.pid).get(`/shades?search=${encodeURIComponent("emina - rose")}`);
    assert.equal(data.items.length, 1);
    assert.equal(data.items[0].brand.name, "Emina");
  });

  it("returns an empty list when nothing matches", async () => {
    await createShade();
    const { status, data } = await as(users.pid).get("/shades?search=unknown");
    assert.equal(status, 200);
    assert.deepEqual(data.items, []);
  });

  it("never lists the composition, not even for admin", async () => {
    await createShade({ composition });
    const { data } = await as(users.admin).get("/shades");
    assert.equal("composition" in data.items[0], false);
  });
});

describe("GET /shades/filter-options", () => {
  it("lists only the values that shades use", async () => {
    await createShade();
    const { data } = await as(users.pid).get("/shades/filter-options");
    assert.deepEqual(data.brandNames, ["Emina"]);
    assert.deepEqual(data.seasons, ["summer"]);
  });
});

describe("GET /shades/:id", () => {
  for (const role of ["admin", "rnd", "tsi"] as const) {
    it(`shows the composition of our shade to ${role}`, async () => {
      const shade = await createShade({ composition });
      const { data } = await as(users[role]).get(`/shades/${shade.id}`);
      assert.deepEqual(data.composition, composition);
    });
  }

  it("hides the composition from pid", async () => {
    const shade = await createShade({ composition });
    const { status, data } = await as(users.pid).get(`/shades/${shade.id}`);
    assert.equal(status, 200);
    assert.equal(data.ingredientsInci, "Aqua, Glycerin");
    assert.equal("composition" in data, false);
  });

  it("has no composition for a competitor shade", async () => {
    const shade = await createShade({ brand: "Dinto" });
    const { data } = await as(users.admin).get(`/shades/${shade.id}`);
    assert.equal("composition" in data, false);
  });

  it("links benchmarks in both directions", async () => {
    const own = await createShade({ name: "Rose" });
    const competitor = await createShade({ brand: "Dinto", product: "Blur Tint", name: "Rhea" });
    await db.insert(shadeBenchmarks).values({ shadeId: own.id, benchmarkShadeId: competitor.id });
    const ownDetail = await as(users.pid).get(`/shades/${own.id}`);
    const competitorDetail = await as(users.pid).get(`/shades/${competitor.id}`);
    assert.deepEqual(namesOf(ownDetail.data.benchmarkedTo), ["Rhea"]);
    assert.deepEqual(namesOf(competitorDetail.data.benchmarkFor), ["Rose"]);
  });

  it("refuses an unknown shade", async () => {
    assertRefused(await as(users.admin).get(`/shades/${randomUUID()}`), 404, "SHADE_NOT_FOUND");
  });
});

describe("GET /shades/nearest", () => {
  it("lists the nearest shades first, our own apart from competitors", async () => {
    await createShade({ name: "Far", hex: "#2244aa" });
    await createShade({ name: "Near", hex: "#a5404e" });
    await createShade({ brand: "Dinto", product: "Blur Tint", name: "Competitor", hex: "#a5404e" });
    const { data } = await as(users.pid).get("/shades/nearest?hex=%23a5404e");
    assert.deepEqual(namesOf(data.own), ["Near", "Far"]);
    assert.deepEqual(namesOf(data.external), ["Competitor"]);
  });

  it("looks only in the chosen sub-category", async () => {
    await createShade({ name: "Tint", code: "TG" });
    await createShade({ name: "Velvet", code: "V", product: "Velvet Matte" });
    const { data } = await as(users.pid).get(`/shades/nearest?hex=%23a5404e&productFormatItemId=${itemIds.V}`);
    assert.deepEqual(namesOf(data.own), ["Velvet"]);
  });

  it("refuses an invalid HEX", async () => {
    assertRefused(await as(users.pid).get("/shades/nearest?hex=red"), 422);
  });
});

describe("GET /shades/:id/similar", () => {
  it("leaves out the same product and formats that may not be benchmarked", async () => {
    const shade = await createShade({ name: "Rose" });
    await createShade({ name: "Same product" });
    await createShade({ brand: "Dinto", product: "Blur Tint", name: "Other product" });
    await createShade({ brand: "Dinto", product: "Powder", code: "BP", name: "Blush" });
    const { data } = await as(users.pid).get(`/shades/${shade.id}/similar`);
    assert.deepEqual(namesOf(data), ["Other product"]);
  });

  it("refuses an unknown shade", async () => {
    assertRefused(await as(users.pid).get(`/shades/${randomUUID()}/similar`), 404, "SHADE_NOT_FOUND");
  });
});
