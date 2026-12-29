import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import type { ClassificationConfig } from "@color-bank-hub/contracts/color-classification";
import { as, assertRefused, colors, createShade, formatIds, itemIds, testConfig, users } from "./helpers.js";

/** Rules that call every color warm and spring. */
const allWarmSpring: ClassificationConfig = {
  ...testConfig,
  undertone: { model: "hsl", rules: [{ label: "warm" }] },
  season: { model: "hsl", rules: [{ label: "spring" }] },
};
const save = (config: ClassificationConfig, productFormatId = formatIds["Lip Tint"]) =>
  as(users.admin).post("/classification-configs", { productFormatId, config, note: "Test" });
const seasonOf = async (id: string) => (await as(users.admin).get(`/shades/${id}`)).data.season;

describe("GET /classification-configs/active", () => {
  it("gives the active rules to every role", async () => {
    const { status, data } = await as(users.pid).get(`/classification-configs/active?productFormatItemId=${itemIds.TG}`);
    assert.equal(status, 200);
    assert.deepEqual(data, testConfig);
  });

  it("refuses an unknown sub-category", async () => {
    assertRefused(await as(users.pid).get("/classification-configs/active?productFormatItemId=999"), 404, "CONFIG_NOT_FOUND");
  });
});

describe("POST /classification-configs", () => {
  it("saves a new active version and classifies the shades of the format again", async () => {
    const tint = await createShade({ code: "TG", hex: colors.coolSummer });
    const velvet = await createShade({ code: "V", product: "Velvet Matte", hex: colors.coolSummer });
    const { status, data } = await save(allWarmSpring);
    assert.equal(status, 201);
    assert.equal(data.version, 2);
    assert.equal(data.isActive, true);
    assert.equal(await seasonOf(tint.id), "spring");
    assert.equal(await seasonOf(velvet.id), "summer");
  });

  it("keeps the older versions in the list", async () => {
    await save(allWarmSpring);
    const { data } = await as(users.admin).get(`/classification-configs?productFormatId=${formatIds["Lip Tint"]}`);
    assert.deepEqual(
      data.map((version: { version: number; isActive: boolean }) => [version.version, version.isActive]),
      [
        [2, true],
        [1, false],
      ],
    );
  });

  const red = { label: "Red", hue: { min: 350, max: 8 } };
  const badConfigs: [reason: string, problem: string, change: Partial<ClassificationConfig>][] = [
    ["INVALID_LABEL", "a renamed season", { season: { model: "hsl", rules: [{ label: "monsoon" }] } }],
    ["CATCH_ALL_REQUIRED", "a last family rule that does not cover every color", { colorFamily: { model: "hsl", rules: [red] } }],
    ["UNKNOWN_FAMILY", "a sub-column of an unknown family", { colorSub: [{ family: "Green", label: "Deep" }] }],
    ["SUB_OUTSIDE_FAMILY", "a sub-column outside its family", { colorSub: [{ family: "Red", label: "Far", hue: { min: 100, max: 120 } }] }],
  ];
  for (const [reason, problem, change] of badConfigs) {
    it(`refuses ${problem} and keeps the active version`, async () => {
      assertRefused(await save({ ...testConfig, ...change }), 422, reason);
      const { data } = await as(users.admin).get(`/classification-configs?productFormatId=${formatIds["Lip Tint"]}`);
      assert.equal(data.length, 1);
    });
  }

  it("refuses an unknown product format", async () => {
    assertRefused(await save(testConfig, 999), 404, "FORMAT_NOT_FOUND");
  });
});

describe("PATCH /classification-configs/:id/activate", () => {
  it("goes back to an older version and its labels", async () => {
    const shade = await createShade({ hex: colors.coolSummer });
    await save(allWarmSpring);
    const versions = await as(users.admin).get(`/classification-configs?productFormatId=${formatIds["Lip Tint"]}`);
    const { status, data } = await as(users.admin).patch(`/classification-configs/${versions.data[1].id}/activate`);
    assert.equal(status, 200);
    assert.equal(data.version, 1);
    assert.equal(await seasonOf(shade.id), "summer");
  });

  it("refuses the version that is already active", async () => {
    const { data } = await save(allWarmSpring);
    assertRefused(await as(users.admin).patch(`/classification-configs/${data.id}/activate`), 409, "ALREADY_ACTIVE");
  });

  it("refuses an unknown version", async () => {
    assertRefused(await as(users.admin).patch(`/classification-configs/${randomUUID()}/activate`), 404, "CONFIG_NOT_FOUND");
  });
});
