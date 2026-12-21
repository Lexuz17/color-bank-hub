// Shades. Used by: Color Database table, Shade Mapping (select SKUs + map + detail panel), Data Input manual entry / manage.
// Shades are created by Data Input (data-input-controller); this module only reads and edits them.
//
// Method Path               Handler      Permission     Input (contracts)   DB
// GET    /api/shades        listShades   (auth)         shade.shadeQuery    read  shades + products + brands + product_format_items
//        List filters are exact matches on comma lists (brandNames, seasons, hueMunsells, ...).
//        Rows group by sub-category (sidebar order) before the chosen sort, except sort=format.
// GET    /api/shades/filter-options  listShadeFilterOptions (auth)  -       read  distinct values per list filter
// shortcut: filter options are global, not narrowed to the selected format; scope them if the lists get long.
// GET    /api/shades/:id    findShade    (auth)         uuid                read  same + shade_benchmarks (both directions)
// GET    /api/shades/:id/similar  findSimilarShades (auth)  uuid            read  up to 8 shades for the detail panel carousel.
//        Proposal, confirm with the client: candidates from the sub-categories the shade may be benchmarked with
//        (benchmarkAllowedWith), other products only; the 8 nearest by LCh hue and lightness only (brief: not ΔE),
//        score = hue gap / 15 + lightness gap / 8, lightness only below chroma 10. No cut-off.
// PATCH  /api/shades/:id    updateShade  catalog:write  shade.shadePatch    write shades, shade_benchmarks
//        Used by Data Input > Manage Database (edit row). Body may include benchmarkShadeIds: uuid[] = the full list;
//        the service replaces this shade's shade_benchmarks rows in the same transaction.
//
// To add:
// - Classify on edit: PATCH recomputes colorMetrics() only; labels are not recomputed when the HEX changes.
// - List rows: "Benchmark for" / "Benchmarked to" names for the Color Database columns.
// Benchmark rules (benchmarkShadeIds): this shade is own and each benchmark external -> BUSINESS_RULE BENCHMARK_DIRECTION;
//   same sub-category or an allowed pair (docs/brief/README.md) -> BUSINESS_RULE BENCHMARK_FORMAT_NOT_ALLOWED;
//   every id exists -> BUSINESS_RULE BENCHMARK_NOT_FOUND.
// Rules (service): composition is read with shade:viewComposition, photo keys via verifyUpload("shade-photo"),
// return signed URLs via getFileUrl().

import { uuid } from "@color-bank-hub/contracts/common";
import { shadePatch, shadeQuery } from "@color-bank-hub/contracts/shade";
import type { Context } from "hono";
import { parse } from "#api/core/errors.js";
import type { AppEnv } from "#api/middleware/auth.js";
import * as shades from "#api/services/shade-service.js";

type Ctx = Context<AppEnv>;

export async function listShades(c: Ctx) {
  const query = parse(shadeQuery, c.req.query());
  return c.json({ data: await shades.listShades(query) });
}

export async function listShadeFilterOptions(c: Ctx) {
  return c.json({ data: await shades.listShadeFilterOptions() });
}

export async function findShade(c: Ctx) {
  const id = parse(uuid, c.req.param("id"));
  return c.json({ data: await shades.findShade(id, c.get("user").role) });
}

export async function findSimilarShades(c: Ctx) {
  const id = parse(uuid, c.req.param("id"));
  return c.json({ data: await shades.findSimilarShades(id) });
}

export async function updateShade(c: Ctx) {
  const id = parse(uuid, c.req.param("id"));
  const input = parse(shadePatch, await c.req.json());
  const shade = await shades.updateShade(id, input, c.get("user").role);
  return c.json({ data: shade });
}
