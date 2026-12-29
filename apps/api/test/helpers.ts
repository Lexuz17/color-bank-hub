// Shared by the test files: a separate test database, a fake S3, API calls as a role, and example data.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { after, beforeEach } from "node:test";
import { type ClassificationConfig, classifyColor } from "@color-bank-hub/contracts/color-classification";
import type { Role } from "@color-bank-hub/contracts/rbac";
import {
  brands,
  classificationConfigVersions,
  closeDb,
  createDb,
  productFormatItems,
  productFormats,
  products,
  prototypeRequests,
  reports,
  shades,
  users as usersTable,
} from "@color-bank-hub/db";
import { and, eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";

// ---------- Test database ----------

/** The database of .env with "_test" behind its name. Tests empty it, so it must never be the real one. */
async function prepareTestDatabase() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("API tests only run against a local database (DATABASE_URL)");
  const name = `${url.pathname.slice(1)}_test`;

  const adminDb = createDb(url.href);
  try {
    const [existing] = await adminDb.execute(sql`select 1 from pg_database where datname = ${name}`);
    if (!existing) await adminDb.execute(sql`create database ${sql.identifier(name)}`);
  } catch (error) {
    throw new Error("API tests need PostgreSQL. Start it with `pnpm docker:db`.", { cause: error });
  } finally {
    await closeDb(adminDb);
  }

  url.pathname = `/${name}`;
  process.env.DATABASE_URL = url.href;
  const testDb = createDb(url.href);
  // Migrations print a notice for everything that already exists.
  await testDb.execute(sql`set client_min_messages to warning`);
  await migrate(testDb, { migrationsFolder: fileURLToPath(new URL("../../../packages/db/drizzle", import.meta.url)) });
  await closeDb(testDb);
}

// ---------- Fake S3 ----------

const files = new Map<string, { type: string; size: number }>();

/** Answers only what verifyUpload asks: does this file exist, and what are its type and size? */
const storage = createServer((request, response) => {
  const path = decodeURIComponent((request.url ?? "").split("?")[0]);
  const file = [...files].find(([key]) => path.endsWith(`/${key}`))?.[1];
  response.writeHead(file ? 200 : 404, file && { "content-type": file.type, "content-length": file.size });
  response.end();
});

/** Pretends the browser uploaded a file, and returns its key. */
export function uploadFile(purpose: string, file = { type: "image/jpeg", size: 1024 }) {
  const key = `${purpose}/2026/12/${randomUUID()}.jpg`;
  files.set(key, file);
  return key;
}

await prepareTestDatabase();
await new Promise<void>((resolve) => storage.listen(0, "127.0.0.1", resolve));
process.env.S3_ENDPOINT = `http://127.0.0.1:${(storage.address() as AddressInfo).port}`;
process.env.S3_KEY_PREFIX = "test";

// Imported here and not above: the app reads process.env the moment it is loaded.
const { createApp } = await import("../src/app.js");
export const { db } = await import("../src/lib/db.js");
export { createApp };

after(async () => {
  storage.close();
  storage.closeAllConnections();
  await closeDb(db);
});

// ---------- Users and API calls ----------

const user = (number: number, role: Role, name: string) => ({
  id: `00000000-0000-4000-8000-00000000000${number}`,
  email: `${name.toLowerCase().replace(" ", ".")}@test.invalid`,
  name,
  role,
});

export const users = {
  admin: user(1, "admin", "Admin"),
  rnd: user(2, "rnd", "Rnd"),
  pid: user(3, "pid", "Pid"),
  tsi: user(4, "tsi", "Tsi"),
  otherPid: user(5, "pid", "Other Pid"),
};
type TestUser = (typeof users)[keyof typeof users];

/** Calls the API as this user, or signed out with null. `data` is the answer on success, `error` when it was refused. */
export function as(caller: TestUser | null) {
  const app = createApp({ resolveUser: async () => caller });
  const call = (method: string) => async (path: string, body?: unknown) => {
    const response = await app.request(`/api${path}`, {
      method,
      ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
    const text = await response.text();
    // biome-ignore lint/suspicious/noExplicitAny: every endpoint answers something else
    const { data, error } = (text ? JSON.parse(text) : {}) as { data?: any; error?: { code: string; reason?: string } };
    return { status: response.status, data, error };
  };
  return { get: call("GET"), post: call("POST"), patch: call("PATCH"), put: call("PUT"), delete: call("DELETE") };
}

/** The API refused the call for exactly this reason. */
export function assertRefused(result: { status: number; error?: { code: string; reason?: string } }, status: number, reason?: string) {
  assert.equal(result.status, status, JSON.stringify(result));
  if (reason) assert.equal(result.error?.reason, reason);
}

// ---------- Example data ----------

/** Few and simple cut-offs, so a test can tell the label of a color by its hue and lightness. */
export const testConfig: ClassificationConfig = {
  undertone: {
    model: "hsl",
    rules: [{ label: "neutral", hue: { min: 355, max: 5 } }, { label: "warm", hue: { min: 5, max: 90 } }, { label: "cool" }],
  },
  season: {
    model: "hsl",
    rules: [
      { label: "winter", hue: { min: 315, max: 360 }, lightness: { min: 0, max: 50 } },
      { label: "autumn", lightness: { min: 0, max: 50 } },
      { label: "summer", hue: { min: 315, max: 360 } },
      { label: "spring" },
    ],
  },
  hueMunsell: { model: "lch", rules: [{ label: "R", hue: { min: 0, max: 36 } }, { label: "YR", hue: { min: 36, max: 72 } }, { label: "RP" }] },
  colorFamily: { model: "hsl", rules: [{ label: "Red", hue: { min: 350, max: 8 } }, { label: "Other" }] },
  valueClass: { model: "lch", rules: [{ label: "Dark", lightness: { min: 0, max: 50 } }, { label: "Light" }] },
  chromaClass: { model: "lch", rules: [{ label: "Muted", saturation: { min: 0, max: 25 } }, { label: "Vivid" }] },
};

/** Colors with known labels under testConfig. */
export const colors = {
  coolSummer: "#aa6d78",
  warmAutumn: "#a0522d",
  warmSpring: "#f4a582",
};

const formats = { "Lip Tint": ["TG", "TM"], "Lip Cream": ["V", "LM"], Blush: ["BP", "BL"] };

/** Ids of the product formats, and of their sub-categories by code. Filled again before every test. */
export const formatIds: Record<string, number> = {};
export const itemIds: Record<string, number> = {};

/** Every test starts with the users and the formats above, and nothing else. */
async function resetDatabase() {
  const tables = await db.execute<{ name: string }>(sql`select tablename as name from pg_tables where schemaname = 'public'`);
  const names = tables.map(({ name }) => sql.identifier(name));
  await db.execute(sql`truncate ${sql.join(names, sql`, `)} restart identity cascade`);
  files.clear();

  await db.insert(usersTable).values(Object.values(users).map((row) => ({ ...row, status: "active" as const, emailVerified: true })));
  for (const [name, codes] of Object.entries(formats)) {
    const [format] = await db.insert(productFormats).values({ name }).returning();
    const items = await db
      .insert(productFormatItems)
      .values(codes.map((code) => ({ productFormatId: format.id, name: `${name} ${code}`, code })))
      .returning();
    await db.insert(classificationConfigVersions).values({ productFormatId: format.id, version: 1, config: testConfig, isActive: true });
    formatIds[name] = format.id;
    for (const item of items) itemIds[item.code] = item.id;
  }
}
beforeEach(resetDatabase);

interface ShadeOptions {
  /** Every brand except Emina and Wardah is a competitor. */
  brand?: string;
  product?: string;
  code?: string;
  name?: string;
  hex?: string;
  sku?: string;
  composition?: { name: string; percentage: number }[];
}

/** Creates a shade, and its brand and product when they do not exist yet. */
export async function createShade({ brand = "Emina", product = "Jelly Stain", code = "TG", name = "Rose", ...shade }: ShadeOptions = {}) {
  const isOwn = ["Emina", "Wardah"].includes(brand);
  await db.insert(brands).values({ name: brand, isOwn }).onConflictDoNothing();
  const [brandRow] = await db.select().from(brands).where(eq(brands.name, brand));
  await db.insert(products).values({ brandId: brandRow.id, productFormatItemId: itemIds[code], name: product }).onConflictDoNothing();
  const [productRow] = await db
    .select()
    .from(products)
    .where(and(eq(products.brandId, brandRow.id), eq(products.name, product)));

  const hex = shade.hex ?? colors.coolSummer;
  const values = { ...shade, ...classifyColor(hex, testConfig), hex, name, productId: productRow.id, ingredientsInci: "Aqua, Glycerin" };
  const [row] = await db
    .insert(shades)
    .values(values as typeof shades.$inferInsert)
    .returning();
  return { ...row, brandId: brandRow.id };
}

/** Creates a prototype request directly in this status, without walking through the steps before it. */
export async function createRequest(options: Partial<typeof prototypeRequests.$inferInsert> = {}) {
  const [row] = await db
    .insert(prototypeRequests)
    .values({
      requesterId: users.pid.id,
      type: "gap_filling",
      priority: "medium",
      brandNameNew: "Emina",
      productNameNew: "Glossy Stain",
      targetHex: colors.coolSummer,
      productFormatItemId: itemIds.TG,
      ...options,
    })
    .returning();
  return row;
}

/** Creates a report directly in this status. */
export async function createReport(options: Partial<typeof reports.$inferInsert> = {}) {
  const [row] = await db
    .insert(reports)
    .values({ reporterId: users.pid.id, issueType: "other", description: "The page does not load", priority: "medium", ...options })
    .returning();
  return row;
}
