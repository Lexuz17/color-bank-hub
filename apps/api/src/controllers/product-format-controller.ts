// Product formats: category (product_formats) + sub-category (product_format_items).
// Used by: format tree in Color Database, Shade Mapping, Color Bank, Data Input, My Mappings.
//
// Method Path                  Handler      Permission  Input  DB
// GET    /api/product-formats  listFormats  (auth)      -      read product_formats, product_format_items,
//                                                              count shades per item (shades + products)
//
// Response: tree with shade counts per category and sub-category, plus `code` and `baseType` per item.
// No create/edit endpoint: formats are fixed by the brief (6 categories / 14 items, see the seed).

import type { Context } from "hono";
import type { AppEnv } from "#api/middleware/auth.js";
import * as formats from "#api/services/product-format-service.js";
import { z } from "zod";

type Ctx = Context<AppEnv>;

export async function listFormats(c: Ctx) {
  return c.json({ data: await formats.listFormats() });
}

export async function setCrossBaseBenchmark(c: Ctx) {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id < 1) return c.json({ error: "Invalid product format id" }, 400);
  const body = z.object({ enabled: z.boolean() }).parse(await c.req.json());
  const format = await formats.setCrossBaseBenchmark(id, body.enabled);
  if (!format) return c.json({ error: "Product format not found" }, 404);
  return c.json({ data: format });
}
