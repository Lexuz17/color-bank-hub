import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import { auditLogs, users as usersTable } from "@color-bank-hub/db";
import { as, assertRefused, db, users } from "./helpers.js";

async function createPendingUser() {
  const [row] = await db.insert(usersTable).values({ name: "New", email: "new@test.invalid", status: "pending" }).returning();
  return row;
}

describe("GET /users", () => {
  it("lists every account for admin", async () => {
    await createPendingUser();
    const { status, data } = await as(users.admin).get("/users");
    assert.equal(status, 200);
    assert.equal(data.length, 6);
  });
});

describe("PATCH /users/:id", () => {
  it("approves an account and gives it a role in one step", async () => {
    const pending = await createPendingUser();
    const { status, data } = await as(users.admin).patch(`/users/${pending.id}`, { role: "tsi", status: "active" });
    assert.equal(status, 200);
    assert.equal(data.role, "tsi");
    assert.equal(data.status, "active");
  });

  it("changes a role and records who did it", async () => {
    const { data } = await as(users.admin).patch(`/users/${users.pid.id}`, { role: "rnd" });
    assert.equal(data.role, "rnd");
    const [log] = await db.select().from(auditLogs);
    assert.equal(log.actorId, users.admin.id);
    assert.deepEqual(
      [log.before, log.after],
      [
        { role: "pid", status: "active" },
        { role: "rnd", status: "active" },
      ],
    );
  });

  it("refuses to approve an account without a role", async () => {
    const pending = await createPendingUser();
    assertRefused(await as(users.admin).patch(`/users/${pending.id}`, { status: "active" }), 422, "ROLE_REQUIRED");
  });

  it("refuses admin who changes their own account", async () => {
    assertRefused(await as(users.admin).patch(`/users/${users.admin.id}`, { role: "pid" }), 422, "CANNOT_CHANGE_SELF");
  });

  it("refuses an empty change", async () => {
    assertRefused(await as(users.admin).patch(`/users/${users.pid.id}`, {}), 400, "EMPTY_UPDATE");
  });

  it("refuses an unknown account", async () => {
    assertRefused(await as(users.admin).patch(`/users/${randomUUID()}`, { role: "pid" }), 404, "USER_NOT_FOUND");
  });
});
