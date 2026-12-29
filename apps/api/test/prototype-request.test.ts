import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import { as, assertRefused, colors, createRequest, createShade, itemIds, uploadFile, users } from "./helpers.js";

const composition = [{ name: "Red 7 Lake", percentage: 20 }];

/** What the New request form sends. */
async function requestBody(change: object = {}) {
  const shade = await createShade({ name: "On the map" });
  return {
    type: "gap_filling",
    brandNameNew: "Emina",
    productNameNew: "Glossy Stain",
    targetHex: colors.coolSummer,
    productFormatItemId: itemIds.TG,
    targetMap: { name: "Emina - Jelly Stain", viewMode: "season", shadeIds: [shade.id] },
    ...change,
  };
}

describe("POST /prototype-requests", () => {
  for (const role of ["admin", "pid", "tsi"] as const) {
    it(`lets ${role} request a color, with labels from the active rules`, async () => {
      const { status, data } = await as(users[role]).post("/prototype-requests", await requestBody());
      assert.equal(status, 201);
      assert.equal(data.status, "pending");
      assert.equal(data.requester.id, users[role].id);
      assert.equal(data.targetLabels.season, "summer");
      assert.equal(data.targetMap.shades.length, 1);
    });
  }

  it("takes the target color from the benchmark", async () => {
    const benchmark = await createShade({ brand: "Dinto", product: "Blur Tint", name: "Rhea", hex: colors.warmSpring });
    const body = await requestBody({ type: "benchmark_matching", benchmarkShadeId: benchmark.id });
    const { data } = await as(users.pid).post("/prototype-requests", body);
    assert.equal(data.targetHex, colors.warmSpring);
    assert.equal(data.benchmark.name, "Rhea");
  });

  it("refuses benchmark matching without a benchmark", async () => {
    const body = await requestBody({ type: "benchmark_matching" });
    assertRefused(await as(users.pid).post("/prototype-requests", body), 422, "BENCHMARK_REQUIRED");
  });

  it("refuses a benchmark of our own brand", async () => {
    const own = await createShade({ name: "Rose" });
    const body = await requestBody({ type: "benchmark_matching", benchmarkShadeId: own.id });
    assertRefused(await as(users.pid).post("/prototype-requests", body), 422, "BENCHMARK_NOT_EXTERNAL");
  });

  it("refuses a map with shades of another sub-category", async () => {
    const body = await requestBody({ productFormatItemId: itemIds.V });
    assertRefused(await as(users.pid).post("/prototype-requests", body), 422, "TARGET_MAP_FORMAT_MISMATCH");
  });
});

describe("GET /prototype-requests", () => {
  it("shows every request to rnd", async () => {
    await createRequest({ requesterId: users.pid.id });
    await createRequest({ requesterId: users.otherPid.id });
    const { data } = await as(users.rnd).get("/prototype-requests");
    assert.equal(data.pagination.total, 2);
    assert.equal(data.requesters.length, 2);
  });

  it("shows pid only their own requests, whatever the query asks for", async () => {
    const own = await createRequest({ requesterId: users.pid.id });
    await createRequest({ requesterId: users.otherPid.id });
    const { data } = await as(users.pid).get(`/prototype-requests?scope=all&requesterId=${users.otherPid.id}`);
    assert.deepEqual(
      data.items.map((item: { id: string }) => item.id),
      [own.id],
    );
    assert.equal(data.counts.all, 1);
    assert.deepEqual(data.requesters, []);
  });

  it("filters by status while the counts keep every status", async () => {
    for (const status of ["pending", "approved", "formulating", "completed", "declined"] as const) await createRequest({ status });
    const { data } = await as(users.admin).get("/prototype-requests?status=closed");
    assert.equal(data.pagination.total, 2);
    assert.deepEqual(data.counts, { all: 5, pending: 1, approved: 1, formulating: 1, closed: 2 });
  });

  it("searches in the benchmark too", async () => {
    const benchmark = await createShade({ brand: "Dinto", product: "Blur Tint", name: "Rhea" });
    const match = await createRequest({ type: "benchmark_matching", shadeId: benchmark.id });
    await createRequest();
    const { data } = await as(users.admin).get(`/prototype-requests?search=${encodeURIComponent("dinto rhea")}`);
    assert.deepEqual(
      data.items.map((item: { id: string }) => item.id),
      [match.id],
    );
  });

  it("counts the day in Jakarta time, not in UTC", async () => {
    // 01:00 on 25 December in Jakarta.
    await createRequest({ createdAt: new Date("2026-12-24T18:00:00Z") });
    const total = async (day: string) =>
      (await as(users.admin).get(`/prototype-requests?requestedFrom=${day}&requestedTo=${day}`)).data.pagination.total;
    assert.equal(await total("2026-12-25"), 1);
    assert.equal(await total("2026-12-24"), 0);
  });
});

describe("GET /prototype-requests/:id", () => {
  it("shows the composition to the requester when they are tsi", async () => {
    const request = await createRequest({ requesterId: users.tsi.id, status: "completed", composition });
    const { data } = await as(users.tsi).get(`/prototype-requests/${request.id}`);
    assert.deepEqual(data.composition, composition);
  });

  it("hides the composition from pid, on their own request and in the list", async () => {
    const request = await createRequest({ requesterId: users.pid.id, status: "completed", composition });
    const detail = await as(users.pid).get(`/prototype-requests/${request.id}`);
    const list = await as(users.pid).get("/prototype-requests");
    assert.equal(detail.status, 200);
    assert.equal("composition" in detail.data, false);
    assert.equal("composition" in list.data.items[0], false);
  });

  it("answers not found for the request of someone else", async () => {
    const request = await createRequest({ requesterId: users.otherPid.id });
    assertRefused(await as(users.pid).get(`/prototype-requests/${request.id}`), 404, "REQUEST_NOT_FOUND");
  });
});

describe("PATCH /prototype-requests/:id/status", () => {
  const move = (user: (typeof users)[keyof typeof users], id: string, body: object) => as(user).patch(`/prototype-requests/${id}/status`, body);

  it("gives an approved request its name and records who approved it", async () => {
    const request = await createRequest({ targetLabels: { hueMunsell: "YR" } });
    const { status, data } = await move(users.admin, request.id, { status: "approved" });
    assert.equal(status, 200);
    assert.equal(data.autoName, "Yellow-Red_TG001");
    assert.equal(data.statusChanges[0].actor.name, users.admin.name);
  });

  it("numbers each sub-category on its own", async () => {
    const names = [];
    for (const code of ["TG", "TG", "V"]) {
      const request = await createRequest({ productFormatItemId: itemIds[code], targetLabels: { hueMunsell: "R" } });
      names.push((await move(users.admin, request.id, { status: "approved" })).data.autoName);
    }
    assert.deepEqual(names, ["Red_TG001", "Red_TG002", "Red_V001"]);
  });

  it("gives different numbers to requests approved at the same moment", async () => {
    const requests = await Promise.all(Array.from({ length: 5 }, () => createRequest({ targetLabels: { hueMunsell: "R" } })));
    const results = await Promise.all(requests.map((request) => move(users.admin, request.id, { status: "approved" })));
    assert.deepEqual(results.map((result) => result.data.autoName).sort(), ["Red_TG001", "Red_TG002", "Red_TG003", "Red_TG004", "Red_TG005"]);
  });

  it("declines with a reason", async () => {
    const request = await createRequest();
    const { data } = await move(users.admin, request.id, { status: "declined", declineReason: "Outside the brief" });
    assert.equal(data.status, "declined");
    assert.equal(data.declineReason, "Outside the brief");
  });

  it("lets rnd start formulating", async () => {
    const request = await createRequest({ status: "approved" });
    assert.equal((await move(users.rnd, request.id, { status: "formulating" })).data.status, "formulating");
  });

  it("refuses to decline without a reason", async () => {
    const request = await createRequest();
    assertRefused(await move(users.admin, request.id, { status: "declined" }), 422, "DECLINE_REASON_REQUIRED");
  });

  it("refuses an approval by rnd", async () => {
    const request = await createRequest();
    assertRefused(await move(users.rnd, request.id, { status: "approved" }), 403, "DECIDE_NOT_ALLOWED");
  });

  for (const [from, to] of [
    ["pending", "formulating"],
    ["approved", "approved"],
    ["declined", "approved"],
    ["completed", "formulating"],
  ] as const) {
    it(`refuses to move from ${from} to ${to}`, async () => {
      const request = await createRequest({ status: from });
      assertRefused(await move(users.admin, request.id, { status: to }), 409, "INVALID_TRANSITION");
    });
  }

  it("refuses an unknown request", async () => {
    assertRefused(await move(users.admin, randomUUID(), { status: "approved" }), 404, "REQUEST_NOT_FOUND");
  });
});

describe("PATCH /prototype-requests/:id/formulation", () => {
  it("saves a draft and stays formulating", async () => {
    const request = await createRequest({ status: "formulating" });
    const { data } = await as(users.rnd).patch(`/prototype-requests/${request.id}/formulation`, { composition, baseType: "Jelly Stain" });
    assert.equal(data.status, "formulating");
    assert.deepEqual(data.composition, composition);
    assert.equal(data.baseType, "Jelly Stain");
  });

  it("refuses a request that is not formulating", async () => {
    const request = await createRequest({ status: "approved" });
    const result = await as(users.rnd).patch(`/prototype-requests/${request.id}/formulation`, { resultNotes: "Too early" });
    assertRefused(result, 409, "NOT_FORMULATING");
  });

  it("refuses a file that was uploaded for something else", async () => {
    const request = await createRequest({ status: "formulating" });
    const resultPhotoKeys = [uploadFile("shade-photo")];
    const result = await as(users.rnd).patch(`/prototype-requests/${request.id}/formulation`, { resultPhotoKeys });
    assertRefused(result, 422, "UPLOAD_PURPOSE_MISMATCH");
  });
});

describe("POST /prototype-requests/:id/complete", () => {
  it("finishes a request with a result photo", async () => {
    const request = await createRequest({ status: "formulating" });
    const resultPhotoKeys = [uploadFile("prototype-result")];
    const { status, data } = await as(users.rnd).post(`/prototype-requests/${request.id}/complete`, { resultPhotoKeys, resultNotes: "Good" });
    assert.equal(status, 200);
    assert.equal(data.status, "completed");
    assert.equal(data.resultPhotos.length, 1);
  });

  it("refuses to finish without a photo and saves nothing", async () => {
    const request = await createRequest({ status: "formulating", resultNotes: "Draft" });
    const result = await as(users.rnd).post(`/prototype-requests/${request.id}/complete`, { resultNotes: "Not saved" });
    assertRefused(result, 422, "RESULT_REQUIRED");
    const { data } = await as(users.rnd).get(`/prototype-requests/${request.id}`);
    assert.equal(data.status, "formulating");
    assert.equal(data.resultNotes, "Draft");
  });
});

describe("GET /prototype-requests/nearest", () => {
  const nearest = async (user: (typeof users)[keyof typeof users], query = "") => {
    const { data } = await as(user).get(`/prototype-requests/nearest?hex=%23a5404e${query}`);
    return data.map((prototype: { autoName: string }) => prototype.autoName);
  };

  it("lists completed prototypes, nearest first", async () => {
    await createRequest({ status: "completed", autoName: "Far", targetHex: "#2244aa" });
    await createRequest({ status: "completed", autoName: "Near", targetHex: "#a5404e" });
    await createRequest({ status: "formulating", autoName: "In progress", targetHex: "#a5404e" });
    assert.deepEqual(await nearest(users.rnd), ["Near", "Far"]);
  });

  it("also lists requests in progress with stage=all, but never declined ones", async () => {
    await createRequest({ status: "formulating", autoName: "In progress", targetHex: "#a5404e" });
    await createRequest({ status: "declined", autoName: "Declined", targetHex: "#a5404e" });
    assert.deepEqual(await nearest(users.rnd, "&stage=all"), ["In progress"]);
  });

  it("shows pid only their own prototypes", async () => {
    await createRequest({ requesterId: users.pid.id, status: "completed", autoName: "Own" });
    await createRequest({ requesterId: users.otherPid.id, status: "completed", autoName: "Of someone else" });
    assert.deepEqual(await nearest(users.pid), ["Own"]);
  });
});
