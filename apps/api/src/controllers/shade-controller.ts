// Shades. Used by: Color Database table, Shade Mapping (select SKUs + map + detail panel), Data Input manual entry / manage.
// Shades are created and edited by Data Input (data-input-controller); this module only reads them.
//
// Method Path               Handler      Permission     Input (contracts)   DB
// GET    /api/shades        listShades   (auth)         shade.shadeQuery    read  shades + products + brands + product_format_items
//        List filters are exact matches on comma lists (brandNames, seasons, hueMunsells, ...).
//        origin=own|external narrows to our brands or competitors (Color Bank benchmark picker).
//        Rows group by sub-category (sidebar order) before the chosen sort, except sort=format.
// GET    /api/shades/filter-options  listShadeFilterOptions (auth)  -       read  distinct values per list filter
// shortcut: filter options are global, not narrowed to the selected format; scope them if the lists get long.
// GET    /api/shades/nearest  findNearestShades (auth)  shade.nearestQuery  read  Find by color: the 5 own and 5 external shades nearest
//        to a HEX, optionally in one sub-category. Same score as /similar. Returns { own, external }.
// GET    /api/shades/:id    findShade    (auth)         uuid                read  same + shade_benchmarks (both directions)
// GET    /api/shades/:id/similar  findSimilarShades (auth)  uuid            read  up to 8 shades for the detail panel carousel.
//        Proposal, confirm with the client: candidates from the sub-categories the shade may be benchmarked with
//        (benchmarkAllowedWith), other products only; the 8 nearest by LCh hue and lightness only (brief: not ΔE),
//        score = hue gap / 15 + lightness gap / 8, lightness only below chroma 10. No cut-off.
//
// Rules (service): composition is read with shade:viewComposition,
// return signed URLs via getFileUrl().

import { uuid } from "@color-bank-hub/contracts/common";
import { nearestQuery, shadeQuery } from "@color-bank-hub/contracts/shade";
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

export async function findNearestShades(c: Ctx) {
  const query = parse(nearestQuery, c.req.query());
  return c.json({ data: await shades.findNearestShades(query) });
}

export async function findShade(c: Ctx) {
  const id = parse(uuid, c.req.param("id"));
  return c.json({ data: await shades.findShade(id, c.get("user").role) });
}

export async function findSimilarShades(c: Ctx) {
  const id = parse(uuid, c.req.param("id"));
  return c.json({ data: await shades.findSimilarShades(id) });
}
