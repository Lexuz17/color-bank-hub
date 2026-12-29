import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { as, assertRefused, createReport, createShade, uploadFile, users } from "./helpers.js";

const description = "The color on the map is wrong";
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

describe("POST /reports", () => {
  it("fills in the brand and product of the chosen shade", async () => {
    const shade = await createShade();
    const body = { issueType: "incorrect_shade_data", shadeId: shade.id, description, attachmentKeys: [uploadFile("report-attachment")] };
    const { status, data } = await as(users.pid).post("/reports", body);
    assert.equal(status, 201);
    assert.equal(data.status, "pending");
    assert.equal(data.brand.name, "Emina");
    assert.equal(data.product.name, "Jelly Stain");
    assert.equal(data.attachments.length, 1);
  });

  it("accepts another problem without a shade", async () => {
    const { status } = await as(users.tsi).post("/reports", { issueType: "other", description });
    assert.equal(status, 201);
  });

  it("refuses a shade problem without a shade", async () => {
    assertRefused(await as(users.pid).post("/reports", { issueType: "wrong_color_mapping", description }), 422, "REPORT_SHADE_REQUIRED");
  });

  it("refuses a missing SKU without a product", async () => {
    assertRefused(await as(users.pid).post("/reports", { issueType: "missing_sku", description }), 422, "REPORT_PRODUCT_REQUIRED");
  });

  it("refuses a shade of another product", async () => {
    const shade = await createShade();
    const other = await createShade({ product: "Glossy Stain" });
    const body = { issueType: "incorrect_shade_data", shadeId: shade.id, productId: other.productId, description };
    assertRefused(await as(users.pid).post("/reports", body), 422, "PRODUCT_SHADE_MISMATCH");
  });

  it("refuses an attachment that was never uploaded", async () => {
    const body = { issueType: "other", description, attachmentKeys: ["report-attachment/2026/12/missing.jpg"] };
    assertRefused(await as(users.pid).post("/reports", body), 422, "UPLOAD_NOT_FOUND");
  });
});

describe("GET /reports and /reports/:id", () => {
  it("shows every report to admin and only their own to pid", async () => {
    await createReport({ reporterId: users.pid.id });
    await createReport({ reporterId: users.otherPid.id });
    assert.equal((await as(users.admin).get("/reports")).data.pagination.total, 2);
    assert.equal((await as(users.pid).get("/reports?scope=all")).data.pagination.total, 1);
  });

  it("closes a resolved report after the review days", async () => {
    const expired = await createReport({ status: "resolved", resolvedAt: daysAgo(30) });
    const recent = await createReport({ status: "resolved", resolvedAt: new Date() });
    const { data } = await as(users.pid).get(`/reports/${expired.id}`);
    assert.equal(data.status, "closed");
    assert.equal(data.autoClosed, true);
    assert.equal(data.events[0].actor?.name ?? null, null);
    assert.equal((await as(users.pid).get(`/reports/${recent.id}`)).data.status, "resolved");
  });

  it("answers not found for the report of someone else", async () => {
    const report = await createReport({ reporterId: users.otherPid.id });
    assertRefused(await as(users.pid).get(`/reports/${report.id}`), 404, "REPORT_NOT_FOUND");
  });
});

describe("PATCH /reports/:id", () => {
  const move = (user: (typeof users)[keyof typeof users], id: string, body: object) => as(user).patch(`/reports/${id}`, body);

  it("lets rnd resolve a report and its reporter confirm it", async () => {
    const report = await createReport();
    const resolved = await move(users.rnd, report.id, { status: "resolved", note: "Fixed" });
    assert.equal(resolved.data.status, "resolved");
    assert.equal(resolved.data.resolutionNote, "Fixed");
    assert.ok(resolved.data.reviewDeadline);
    const closed = await move(users.pid, report.id, { status: "closed" });
    assert.equal(closed.data.status, "closed");
    assert.equal(closed.data.autoClosed, false);
  });

  it("lets the reporter reopen a resolved report with a note", async () => {
    const report = await createReport({ status: "resolved", resolvedAt: new Date() });
    const { data } = await move(users.pid, report.id, { status: "pending", note: "Still wrong" });
    assert.equal(data.status, "pending");
    assert.equal(data.resolvedAt, null);
    assert.equal(data.feedbackNote, "Still wrong");
  });

  it("refuses to reject or reopen without a note", async () => {
    const pending = await createReport();
    const resolved = await createReport({ status: "resolved", resolvedAt: new Date() });
    assertRefused(await move(users.admin, pending.id, { status: "rejected" }), 422, "NOTE_REQUIRED");
    assertRefused(await move(users.pid, resolved.id, { status: "pending" }), 422, "NOTE_REQUIRED");
  });

  it("refuses pid who resolves their own report", async () => {
    const report = await createReport();
    assertRefused(await move(users.pid, report.id, { status: "resolved" }), 403, "MISSING_PERMISSION");
  });

  it("refuses admin who confirms the report of someone else", async () => {
    const report = await createReport({ status: "resolved", resolvedAt: new Date() });
    assertRefused(await move(users.admin, report.id, { status: "closed" }), 403, "MISSING_PERMISSION");
  });

  it("refuses to close a pending report", async () => {
    const report = await createReport();
    assertRefused(await move(users.admin, report.id, { status: "closed" }), 409, "INVALID_TRANSITION");
  });
});
