import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import { type Role, roles } from "@color-bank-hub/contracts/rbac";
import { as, assertRefused, createApp, users } from "./helpers.js";

type Method = "get" | "post" | "patch";
const id = randomUUID();

describe("app", () => {
  it("answers the health check without a user", async () => {
    const response = await createApp({ resolveUser: async () => null }).request("/health");
    assert.equal(response.status, 200);
  });

  it("answers an unknown endpoint with a structured error", async () => {
    const response = await createApp({ resolveUser: async () => users.admin }).request("/api/missing");
    const { error } = await response.json();
    assert.equal(response.status, 404);
    assert.equal(error.reason, "ROUTE_NOT_FOUND");
    assert.ok(error.requestId);
    assert.equal(error.requestId, response.headers.get("x-request-id"));
  });

  it("refuses a body that is not JSON", async () => {
    const response = await createApp({ resolveUser: async () => users.admin }).request("/api/reports", { method: "POST", body: "{" });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.reason, "INVALID_JSON");
  });

  it("returns the signed-in user", async () => {
    const { status, data } = await as(users.tsi).get("/me");
    assert.equal(status, 200);
    assert.equal(data.role, "tsi");
  });
});

describe("signed out", () => {
  for (const path of ["/me", "/brands", "/shades", "/mappings", "/reports", "/prototype-requests", "/users"]) {
    it(`refuses GET ${path}`, async () => {
      const result = await as(null).get(path);
      assertRefused(result, 401);
      assert.equal(result.error?.code, "UNAUTHORIZED");
    });
  }
});

describe("permissions", () => {
  // The empty body never saves anything: an allowed role gets past the permission check and is refused for the body instead.
  const endpoints: [method: Method, path: string, allowed: Role[]][] = [
    ["post", "/data-input/preview", ["admin", "rnd"]],
    ["post", "/data-input/commit", ["admin", "rnd"]],
    ["patch", `/data-input/shades/${id}`, ["admin", "rnd"]],
    ["get", "/classification-configs?productFormatId=1", ["admin"]],
    ["post", "/classification-configs", ["admin"]],
    ["patch", `/classification-configs/${id}/activate`, ["admin"]],
    ["get", "/users", ["admin"]],
    ["patch", `/users/${id}`, ["admin"]],
    ["post", "/reports", ["admin", "rnd", "pid", "tsi"]],
    ["post", "/prototype-requests", ["admin", "pid", "tsi"]],
    ["patch", `/prototype-requests/${id}/status`, ["admin", "rnd"]],
    ["patch", `/prototype-requests/${id}/formulation`, ["admin", "rnd"]],
    ["post", `/prototype-requests/${id}/complete`, ["admin", "rnd"]],
  ];
  for (const [method, path, allowed] of endpoints) {
    it(`${method.toUpperCase()} ${path.replace(id, ":id").split("?")[0]} is only for ${allowed.join(", ")}`, async () => {
      for (const role of roles) {
        const result = await as(users[role])[method](path, method === "get" ? undefined : {});
        if (allowed.includes(role)) assert.notEqual(result.status, 403, role);
        else assertRefused(result, 403, "MISSING_PERMISSION");
      }
    });
  }
});

describe("invalid input", () => {
  const requests: [method: Method, path: string, body?: object][] = [
    ["get", "/shades?page=0"],
    ["get", "/shades?pageSize=501"],
    ["get", "/shades?sort=unsafe"],
    ["get", "/shades?productFormatId=bad"],
    ["get", "/shades/not-a-uuid"],
    ["post", "/reports", { description: "short" }],
    ["post", "/prototype-requests", { status: "approved" }],
    ["post", "/data-input/preview", { rows: [] }],
    ["post", "/data-input/commit", { rows: Array(501).fill({}) }],
    ["patch", `/prototype-requests/${id}/status`, { status: "pending" }],
    ["patch", `/prototype-requests/${id}/formulation`, {}],
    ["patch", `/reports/${id}`, { status: "approved" }],
    ["patch", "/data-input/shades/not-a-uuid", { hex: "#aa6d78" }],
  ];
  for (const [method, path, body] of requests) {
    const text = body && JSON.stringify(body).slice(0, 40);
    it(`refuses ${method.toUpperCase()} ${path.replace(id, ":id")}${text ? ` with ${text}` : ""}`, async () => {
      const result = await as(users.admin)[method](path, body);
      assertRefused(result, 422);
      assert.equal(result.error?.code, "VALIDATION_ERROR");
    });
  }
});

describe("POST /uploads", () => {
  const photo = { purpose: "shade-photo", contentType: "image/webp", size: 1024 };

  it("gives a key and an upload link", async () => {
    const { status, data } = await as(users.rnd).post("/uploads", photo);
    assert.equal(status, 201);
    assert.match(data.key, /^shade-photo\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.webp$/);
    assert.ok(data.uploadUrl);
  });

  it("lets pid upload a report attachment", async () => {
    const { status } = await as(users.pid).post("/uploads", { ...photo, purpose: "report-attachment", contentType: "application/pdf" });
    assert.equal(status, 201);
  });

  it("refuses a wrong file type, a file that is too large and an unknown purpose", async () => {
    assertRefused(await as(users.rnd).post("/uploads", { ...photo, contentType: "application/pdf" }), 422, "FILE_REJECTED");
    assertRefused(await as(users.rnd).post("/uploads", { ...photo, size: 6 * 1024 ** 2 }), 422, "FILE_REJECTED");
    assertRefused(await as(users.rnd).post("/uploads", { ...photo, purpose: "avatar" }), 422);
  });

  it("refuses tsi who uploads a shade photo", async () => {
    assertRefused(await as(users.tsi).post("/uploads", photo), 403, "MISSING_PERMISSION");
  });
});
