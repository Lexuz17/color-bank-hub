import { Hono } from "hono";
import * as shades from "#api/controllers/shade-controller.js";
import type { AppEnv } from "#api/middleware/auth.js";

export const shadeRoutes = new Hono<AppEnv>()
  .get("/shades/filter-options", shades.listShadeFilterOptions)
  .get("/shades/nearest", shades.findNearestShades)
  .get("/shades", shades.listShades)
  .get("/shades/:id/similar", shades.findSimilarShades)
  .get("/shades/:id", shades.findShade);
