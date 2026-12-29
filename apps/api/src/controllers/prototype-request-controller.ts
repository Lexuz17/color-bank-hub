// Prototype requests (Color Bank). Used by: Color Bank list, detail, new request form, formulation.
// Prototypes are colors that do not exist yet: they never go into shades / Color Database.
//
// Method Path                                     Handler            Permission         Input (contracts)            DB
// GET    /api/prototype-requests                  listRequests       (auth)             prototype.prototypeQuery     read  prototype_requests + users + benchmark shade
//        scope=mine|all, status (closed = completed + declined), productFormatItemId, search (name, target brand/product, benchmark), type,
//        priority, requesterId (scope all only), requestedFrom / requestedTo (days in Asia/Jakarta)
//        -> { items, pagination, counts (per status chip), formatCounts (per sub-category), requesters (scope all only) }
// GET    /api/prototype-requests/nearest          findNearestPrototypes (auth)          prototype.nearestPrototypeQuery  read  prototype_requests
//        The 5 prototypes whose target HEX is nearest. stage=completed (default, Find by color) or all (New request: also pending,
//        approved and formulating). Declined ones are never included. Without prototype:process only their own requests.
// GET    /api/prototype-requests/:id              findRequest        (auth)             uuid                         read  same + target map shades + photo links
// POST   /api/prototype-requests                  createRequest      prototype:create   prototype.prototypeInput     write prototype_requests
// PATCH  /api/prototype-requests/:id/status       transition         prototype:process  prototype.transitionInput    write prototype_requests, audit_logs
// PATCH  /api/prototype-requests/:id/formulation  updateFormulation  prototype:process  prototype.formulationInput    write prototype_requests
// POST   /api/prototype-requests/:id/complete     completeFormulation prototype:process prototype.formulationInput    write prototype_requests, audit_logs
//
// Flow: requester picks a map (Mine or System) and a target -> pending -> Admin approves (name is made) or declines ->
// Admin/R&D start formulating, upload result photos, composition, base, notes ("Save draft" = PATCH formulation) ->
// "Done Formulating" = POST complete: saves the formulation and moves to completed (shown as Result uploaded) in one transaction.
//
// Who does what:
// | Action                                         | Roles               | Permission (contracts/rbac.ts) |
// | New request                                    | Admin, PID, TSI     | prototype:create               |
// | See every request (All, Pending review,        | Admin, R&D          | prototype:process              |
// |   Formulating)                                 |                     |                                |
// | See own requests only ("My requests")          | everyone else       | -                              |
// | Approve / Decline (pending)                    | Admin               | prototype:decide               |
// | Start formulating, formulate, complete         | Admin, R&D          | prototype:process              |
//
// Rules (service):
// - statusChanges (list and detail): who moved the request to each status and when, from audit_logs. The first step (pending) is
//   requester + createdAt.
// - List: without prototype:process, scope is always mine, so every count holds only their own requests. Status counts
//   ignore the status filter, format counts ignore the format filter; both follow every other filter. :id of someone else's request
//   without prototype:process -> NOT_FOUND REQUEST_NOT_FOUND.
// - Composition is left out without shade:viewComposition (PID), also on the requester's own request.
// - Create: targetMap is a copy of the compared map (name, view, axes, shadeIds), stored so Admin/R&D see the same map
//   even when a "Mine" map is private, edited or deleted later. Every shadeId exists and belongs to productFormatItemId
//   -> BUSINESS_RULE TARGET_MAP_FORMAT_MISMATCH.
// - Benchmark matching: benchmarkShadeId required -> BENCHMARK_REQUIRED; exists -> BENCHMARK_NOT_FOUND; external brand ->
//   BENCHMARK_NOT_EXTERNAL. targetHex becomes the benchmark's HEX.
// - Labels (undertone, season, hue, family, value, chroma) of targetHex come from the active config of the format when the
//   request is made (target_labels). No active config: the request is saved without labels. The requester never types them.
// - Moves (status): pending -> approved | declined; approved -> formulating. Else CONFLICT INVALID_TRANSITION.
//   approved / declined need prototype:decide -> FORBIDDEN DECIDE_NOT_ALLOWED. declined needs declineReason ->
//   BUSINESS_RULE DECLINE_REASON_REQUIRED.
// - Complete: formulating -> completed, only through POST complete. Needs at least one result photo after the save ->
//   BUSINESS_RULE RESULT_REQUIRED, and then nothing is saved.
// - Approve names the request {Munsell hue}_{format code}{running number per format, 3 digits}, e.g. Yellow-Red_TG001
//   ("Unclassified" without labels).
// - Formulation only while formulating -> CONFLICT NOT_FORMULATING. resultPhotoKeys is the full list (max 4); each new key
//   passes verifyUpload("prototype-result").
// Open (client): show prototypes as dots on Shade Mapping? Move a produced prototype into Color Database?

import { uuid } from "@color-bank-hub/contracts/common";
import { formulationInput, nearestPrototypeQuery, prototypeInput, prototypeQuery, transitionInput } from "@color-bank-hub/contracts/prototype";
import type { Context } from "hono";
import { parse } from "#api/core/errors.js";
import type { AppEnv } from "#api/middleware/auth.js";
import * as requests from "#api/services/prototype-request-service.js";

type Ctx = Context<AppEnv>;

export async function listRequests(c: Ctx) {
  const query = parse(prototypeQuery, c.req.query());
  return c.json({ data: await requests.listRequests(query, c.get("user")) });
}

export async function findNearestPrototypes(c: Ctx) {
  const query = parse(nearestPrototypeQuery, c.req.query());
  return c.json({ data: await requests.findNearestPrototypes(query, c.get("user")) });
}

export async function findRequest(c: Ctx) {
  const id = parse(uuid, c.req.param("id"));
  return c.json({ data: await requests.findRequest(id, c.get("user")) });
}

export async function createRequest(c: Ctx) {
  const input = parse(prototypeInput, await c.req.json());
  const request = await requests.createRequest(input, c.get("user"));
  return c.json({ data: request }, 201);
}

export async function transition(c: Ctx) {
  const id = parse(uuid, c.req.param("id"));
  const input = parse(transitionInput, await c.req.json());
  const request = await requests.transition(id, input, c.get("user"));
  return c.json({ data: request });
}

export async function updateFormulation(c: Ctx) {
  const id = parse(uuid, c.req.param("id"));
  const input = parse(formulationInput, await c.req.json());
  return c.json({ data: await requests.updateFormulation(id, input, c.get("user")) });
}

export async function completeFormulation(c: Ctx) {
  const id = parse(uuid, c.req.param("id"));
  const input = parse(formulationInput, await c.req.json());
  return c.json({ data: await requests.completeFormulation(id, input, c.get("user")) });
}
