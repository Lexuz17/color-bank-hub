# Color Bank API

Hono REST API backed by the existing PostgreSQL/Drizzle schema. This first pass covers Color Database, Report, Data Input, and Color Bank. The Color Database, Report, Data Input, and Color Bank pages use these endpoints through the Vite `/api` proxy and TanStack Query. The component showcase and mapping previews remain independent demo screens.

Better Auth handles Google sign-in (plus email/password in development). Every `/api/*` route except `/api/auth/*` requires an active, signed-in user with a role, and write routes enforce the shared permission matrix (see [Access control](#access-control)). Reports, prototypes, decisions, and audit records are attributed to the signed-in user. User-management endpoints are not implemented yet; the web screen is not backed by the API.

## Development

Use the existing root Turbo commands:

```bash
pnpm dev:api
pnpm build
pnpm typecheck
pnpm test
pnpm db:migrate
```

Workspace packages (`@color-bank-hub/db`, `@color-bank-hub/contracts`) are consumed as TypeScript source, so no prebuild is needed; `tsup` bundles them into `dist`. Local scripts load the root `.env` with Node's `--env-file-if-exists`, and `src/env.ts` validates it with zod at startup. `DATABASE_URL` must point to the Docker database's published localhost port when running on the host; Docker Compose supplies its own internal database URL to containers. Keep database credentials in `.env`.

Network settings live in the root `.env` (see `.env.example`):

- `HOST`, `PORT`: API bind address and port (defaults `0.0.0.0`, `3000`; Compose forces `HOST=0.0.0.0`).
- `API_URL`: Vite's backend proxy target.
- `WEB_HOST`, `WEB_PORT`: Vite's bind address and port. Keep `WEB_HOST` and `WEB_ORIGIN` on the same host, since `localhost` and `127.0.0.1` are different origins for Better Auth.
- `VITE_API_BASE_URL`: browser request base, normally `/api` for the same-origin proxy.
- `WEB_ORIGIN`: allowed CORS and Better Auth origin.
- `POSTGRES_BIND_HOST`, `POSTGRES_PORT`: host address and port where Docker publishes PostgreSQL (defaults `127.0.0.1:5432`). Inside Docker it always listens on 5432.

Health: `GET /health` (public). Restart the dev processes after changing `.env`.

## Endpoints

All resource paths below begin with `/api`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/me` | The signed-in user (`id`, `email`, `name`, `role`) |
| GET | `/brands` | Brand lookup |
| GET | `/product-formats` | Categories with nested format items and actual shade counts |
| GET | `/products` | Product lookup, capped at 1,000 records |
| GET | `/shades` | Search, filter, sort, and paginate shades |
| GET | `/shades/filter-options` | Distinct selectable values for Color Database filters |
| GET | `/shades/:id` | Shade, product, brand, and format details |
| GET | `/shades/nearest?hex=&productFormatItemId=` | Find by color: the 5 own and 5 external shades nearest to a HEX |
| GET | `/shades/:id/similar` | 8 nearest shades by hue and lightness (allowed benchmark sub-categories, other products) |
| GET | `/classification-configs/active?productFormatItemId=` | Active color cut-offs (season, family, Munsell hue…) of the sub-category's category |
| GET | `/classification-configs?productFormatId=` | Cut-off versions of a category, newest first |
| POST | `/classification-configs` | Save cut-offs as a new active version and re-classify the category's shades; `{productFormatId, config, note?}` |
| PATCH | `/classification-configs/:id/activate` | Roll back: make an older version active and re-classify |
| POST | `/data-input/preview` | Check rows of names (brand, product, shade…) and return every error and warning per row with the computed labels; writes nothing |
| PATCH | `/data-input/shades/:id` | Edit a shade (Manage Database); a new HEX recomputes its numbers and labels |
| POST | `/data-input/commit` | Check again, then create the missing brands and products, the classified shades and their benchmarks in one transaction; `IMPORT_INVALID` when any row fails |
| GET | `/mappings` | My Mappings library: automatic maps (one per product of an own brand) + the user's saved maps, filters, search, paging, sidebar counts |
| GET | `/mappings/:id` | A saved map (owner only) with its shades |
| POST | `/mappings` | Save a shade map (name, notes, format, shades, view, axes, display toggles) with a copy of the active cut-offs |
| PATCH | `/mappings/:id` | Replace the content of a saved map (owner only) |
| DELETE | `/mappings/:id` | Delete a saved map (owner only) |
| PUT | `/mappings/:id/folder` | Move a saved map into a folder, or out with `folderId: null` |
| POST | `/mapping-folders` | Create a folder (name unique per owner) |
| PATCH | `/mapping-folders/:id` | Rename a folder |
| DELETE | `/mapping-folders/:id` | Delete a folder; its maps move out of it |
| GET, POST | `/reports` | List or submit reports |
| GET, PATCH | `/reports/:id` | Read a report or update its status |
| GET, POST | `/prototype-requests` | List or create Color Bank requests |
| GET | `/prototype-requests/nearest?hex=&productFormatItemId=&stage=` | The 5 nearest prototypes the user may see: `completed` (default) or `all` except declined |
| GET | `/prototype-requests/:id` | Request details |
| PATCH | `/prototype-requests/:id/status` | Approve, decline, or start formulation |
| PATCH | `/prototype-requests/:id/formulation` | Save formulation data while formulating |
| POST | `/prototype-requests/:id/complete` | Save formulation data and complete the request |

Request and response schemas live in `packages/contracts/src/<module>.ts` and are shared with the web app.

Create products using `{brandId, productFormatItemId, name, ingredientsInci, baseType?}`. Product formats use database records. Data Input includes explicit format, brand, and product creation controls for an empty database. Creating a subcategory under an existing parent name reuses that parent; duplicate names/codes return a conflict.

Lists for shades, reports, and requests return:

```json
{"data":{"items":[],"pagination":{"page":1,"pageSize":25,"total":0}}}
```

Other successful responses return `{data: ...}`. Creation returns HTTP 201. Lists accept `page` and `pageSize` (1–100).

Shade filters: `search` (shade/SKU/product/brand), `brandId`, `productFormatItemId`, and exact-match lists `brandNames`, `productNames`, `formatNames`, `undertones`, `seasons`, `hueMunsells`, `colorFamilies`, `valueClasses`, `chromaClasses` (comma-separated; a shade matches any value of a list and every list given). Sorting: `sort=brand|product|format|name|sku|undertone|season|hueMunsell|colorFamily|valueClass|chromaClass|hue|lightness|lchL|lchC|lchH|labA|labB|createdAt`, `direction=asc|desc`. Report filters: `status=pending|resolved|closed|rejected`. Request filters: `status` and `productFormatItemId`. Enum values are lowercase.

## Data input

Manual entry body:

```json
{
  "productId": "UUID-from-products",
  "sku": "EMINA-JELLY-08",
  "name": "08 Ube Mochi",
  "hex": "#aa6d78"
}
```

Optional shade fields: `mayContain`, `lipPhotoUrl`, `swatchPhotoUrl`, and `composition` (`[{name, percentage}]`, own brands only). Images currently use HTTP/HTTPS URLs; binary upload/storage is not implemented.

Import body: `{rows: [/* manual-entry records */]}`, 1–500 rows, up to 2 MB total. Parse spreadsheet/TSV content into these records before calling the endpoint. XLSX file parsing is not included yet. Preview returns row numbers, normalized data, validation errors, and valid-row counts. Commit rejects the entire batch if any row fails; duplicate SKUs are rejected both within a batch and against the database. Database constraints still protect against concurrent duplicate commits.

HEX calculates RGB, HSL, HSV, CIE Lab, and LCh (sRGB, D65). Season, undertone, and business categories are left unclassified until business rules are configured. Editing HEX clears previous classifications to avoid stale values. External-product composition is rejected on writes and omitted on reads. Own-brand composition is also omitted for roles without `shade:viewComposition`.

## Prototype requests

Submit `{type, priority?, description?, brandNameNew, productNameNew, targetHex, productFormatItemId, benchmarkShadeId?, targetMap}`. `targetMap` `{name, viewMode, axisX?, axisY?, shadeIds}` is a copy of the map the requester compared against; every shade must belong to `productFormatItemId`. Benchmark matching needs an external `benchmarkShadeId` and takes its HEX. Labels of the target come from the format's active classification config and are stored with the request. Admin and R&D see every request (`scope=all|mine`), other roles only their own; the list returns `counts` `{mine, all, pending, formulating}`, and `status=closed` means completed or declined. Moves: `pending→approved|declined` (admin only; decline needs `declineReason`), `approved→formulating`; `formulating→completed` only through `POST /:id/complete`, which saves the formulation in the same transaction and needs a result photo. Approve names the request `{Munsell hue}_{format code}{001}`. Formulation (`resultPhotoKeys` max 4, `prototype-result` uploads, composition, base, notes) is editable only while formulating. Status changes are audited.

## Reports

Submit `{issueType, description, brandId?, productId?, shadeId?, attachmentKeys?, priority?}`. `issueType` is `wrong_color_mapping|incorrect_shade_data|missing_sku|other`; the first two need a shade, `missing_sku` needs a product, `other` (also system bugs) needs nothing. Brand, product and shade must agree; product and brand are filled from the shade. Description requires 10–20,000 characters; priority is `low|medium|high`. `attachmentKeys` (max 5) are `report-attachment` upload keys (images or PDF); responses return signed links. Admin and R&D see every report, other roles only their own. The list accepts `scope=mine|all`, `status`, `issueType`, `search`, `priority`, `reporterId` (scope all only), `reportedFrom` and `reportedTo` (`YYYY-MM-DD`, Asia/Jakarta), and also returns `counts` (per status), `issueCounts` and `reporters`. Update with `{status, note?}` (note max 1,000 characters). Moves: `pending→resolved` and `pending→rejected` (admin/R&D; a rejection needs a note), `resolved→closed` (the reporter confirms), `resolved→pending` (the reporter with a note, or admin/R&D), `rejected→pending` (admin/R&D). Other moves return `CONFLICT` `INVALID_TRANSITION`. A resolved report closes by itself after `REPORT_REVIEW_DAYS` (default 3) days (`autoClosed: true`); this happens when reports are read, not on a timer. Responses include `reviewDeadline` while resolved. `GET /reports/:id` also returns `events`: the status history (`from`, `to`, `note`, `autoClosed`, `actor`, `createdAt`), oldest first. Status changes are audited.

## Color Bank workflow

Create:

```json
{
  "type": "gap_filling",
  "priority": "medium",
  "brandNameNew": "Emina",
  "productNameNew": "Jelly Stain",
  "shadeNameNew": "Rosewood",
  "targetHex": "#aa6d78",
  "productFormatItemId": 1,
  "description": "Fill a gap in the current shade range."
}
```

`type`: `gap_filling|benchmark_matching`; optional `targetSeason`: `spring|summer|autumn|winter`. Format ID must exist.

Allowed transitions:

```text
pending -> approved -> formulating -> completed
pending -> declined
```

Decline requires `declineReason`. Approval allocates a format-specific sequence and name inside a transaction with an advisory lock. Invalid or repeated transitions return 409. Status changes are audited in the same transaction.

Formulation fields: `baseType`, `ingredientsInci`, `mayContain`, `composition`, `resultPhotoUrl`, `deltaE`, `resultNotes`. Completion requires a saved result photo URL. API status `completed` corresponds to the UI's “Result uploaded”; it does not automatically create a master shade. Promotion into the catalog is not implemented yet.

## Access control

Who can do what is defined once in `packages/contracts/src/rbac.ts`; the API enforces it with `requirePermission()` on routes, and the web uses the same `can()` to hide actions. Reading data only requires an active account.

| Permission | Routes | Roles |
| --- | --- | --- |
| `catalog:write` | `POST /data-input/*`; `PATCH /data-input/shades/:id` | admin, rnd |
| `shade:viewComposition` | Field-level: `composition` in shade responses | admin, rnd, tsi |
| `report:create` | `POST /reports` | all roles |
| `report:resolve` | Resolve, reject and reopen rejected reports (`PATCH /reports/:id`); see all reports | admin, rnd |
| `prototype:create` | `POST /prototype-requests` | admin, pid, tsi |
| `prototype:process` | `PATCH /prototype-requests/:id/status`, `/formulation`, `POST /:id/complete`; see every request | admin, rnd |
| `prototype:decide` | approve or decline (checked in the service) | admin |
| `user:manage` | Web user-management screen (no API yet) | admin |
| `classification:manage` | `GET`, `POST /classification-configs`; `PATCH /classification-configs/:id/activate` | admin |

To change access, edit the role list in `rbac.ts`. To add a capability, add a `<resource>:<action>` key there and reference it with `requirePermission()` and `useCan()`.

## Validation and errors

Unknown write fields are rejected. UUIDs, HEX values, URLs, pagination, percentage totals, and state transitions are validated. Errors return:

```json
{"error":{"code":"VALIDATION_ERROR","message":"Request validation failed","requestId":"b1f0…","issues":[{"path":"hex","message":"Use a six-digit HEX code"}]}}
{"error":{"code":"NOT_FOUND","reason":"SHADE_NOT_FOUND","message":"Shade not found","requestId":"b1f0…"}}
```

- `code` is general and maps 1:1 to the HTTP status. The list lives in `errorStatus` in `packages/contracts/src/common.ts`. Branch on it in the client.
- `reason` is optional and names the specific cause. Use it for specific UI handling.
- `requestId` equals the `X-Request-Id` response header and the server log entry for 500 errors.
- `issues` appears only with `VALIDATION_ERROR`.

| `code` | HTTP | `reason` values |
|---|---|---|
| `BAD_REQUEST` | 400 | `INVALID_JSON` |
| `UNAUTHORIZED` | 401 | — |
| `FORBIDDEN` | 403 | `ACCOUNT_INACTIVE`, `MISSING_PERMISSION`, `DECIDE_NOT_ALLOWED` |
| `NOT_FOUND` | 404 | `ROUTE_NOT_FOUND`, `SHADE_NOT_FOUND`, `PRODUCT_NOT_FOUND`, `BRAND_NOT_FOUND`, `REPORT_NOT_FOUND`, `REQUEST_NOT_FOUND`, `CONFIG_NOT_FOUND`, `FORMAT_NOT_FOUND`, `MAPPING_NOT_FOUND`, `FOLDER_NOT_FOUND` |
| `CONFLICT` | 409 | `UNIQUE_VIOLATION`, `INVALID_TRANSITION`, `NOT_FORMULATING`, `ALREADY_ACTIVE`, `MAPPING_NAME_TAKEN`, `FOLDER_NAME_TAKEN` |
| `PAYLOAD_TOO_LARGE` | 413 | — |
| `VALIDATION_ERROR` | 422 | — (see `issues`) |
| `BUSINESS_RULE` | 422 | `BRAND_SHADE_MISMATCH`, `PRODUCT_SHADE_MISMATCH`, `BRAND_PRODUCT_MISMATCH`, `REPORT_SHADE_REQUIRED`, `REPORT_PRODUCT_REQUIRED`, `NOTE_REQUIRED`, `RESULT_REQUIRED`, `DECLINE_REASON_REQUIRED`, `TARGET_MAP_FORMAT_MISMATCH`, `BENCHMARK_REQUIRED`, `BENCHMARK_NOT_FOUND`, `BENCHMARK_NOT_EXTERNAL`, `IMPORT_INVALID`, `INVALID_REFERENCE`, `INVALID_LABEL`, `CATCH_ALL_REQUIRED`, `UNKNOWN_FAMILY`, `SUB_OUTSIDE_FAMILY`, `MAPPING_FORMAT_MISMATCH` |
| `INTERNAL` | 500 | — |

Throw with `fail(code, message, reason?)` from `src/core/errors.ts`. Internal SQL and credentials are not sent to clients.

## Tests

`pnpm --filter api test` needs PostgreSQL (`pnpm docker:db`). The tests use their own database, the one of `DATABASE_URL` with `_test` behind its name: it is created and migrated by itself, and emptied before every test. They only run against a local server, so the development data is never touched.

- One file per module in `test/`, with the cases that work and the ones the API must refuse. `routes.test.ts` holds sign-in, permissions per role and invalid input; `validation.test.ts` the schemas and color formulas.
- The tests call the real endpoints without a running server: `await as(users.pid).get("/shades")` from `test/helpers.ts`. Only signing in and S3 are replaced: the role is given, and a fake storage answers for uploaded files.
- `helpers.ts` also creates example data (`createShade`, `createRequest`, `createReport`). The files run one after another because they share the database.

## Structure

`routes (paths + permission guards) -> controllers (HTTP + input validation) -> services (business rules, typed input) -> repositories (SQL) -> PostgreSQL`. Only controllers touch Hono's `Context`; services and repositories never see `unknown` input. Transaction-dependent workflow checks stay beside the locked database updates. User-management API endpoints remain future work.
