import { z } from "zod";
import { type CompositionItem, type Page, type Priority, composition, hex, name, pagination, priority, uuid } from "./common.js";
import { mappingView } from "./mapping.js";
import type { Role } from "./rbac.js";
import { nearestQuery, type Shade } from "./shade.js";

export const prototypeType = z.enum(["benchmark_matching", "gap_filling"]);
export type PrototypeType = z.infer<typeof prototypeType>;
export const prototypeStatus = z.enum(["pending", "approved", "formulating", "completed", "declined"]);
export type PrototypeStatus = z.infer<typeof prototypeStatus>;

/** A copy: the original map may be changed or deleted later. */
export const targetMap = z
  .object({
    name,
    viewMode: mappingView,
    axisX: z.string().max(20).optional(),
    axisY: z.string().max(20).optional(),
    shadeIds: z.array(uuid).min(1).max(2000),
  })
  .strict();
export type TargetMap = z.infer<typeof targetMap>;

export const prototypeInput = z
  .object({
    type: prototypeType,
    priority: priority.default("medium"),
    description: z.string().max(20000).optional(),
    brandNameNew: name,
    productNameNew: name,
    targetHex: hex,
    /** The sub-category of the shades in targetMap. */
    productFormatItemId: z.number().int().positive(),
    benchmarkShadeId: uuid.optional(),
    targetMap,
  })
  .strict();
export type PrototypeInput = z.infer<typeof prototypeInput>;

export const prototypeQuery = pagination.extend({
  /** Without prototype:process, all is treated as mine. */
  scope: z.enum(["mine", "all"]).default("all"),
  /** closed = completed or declined. */
  status: z.enum([...prototypeStatus.options, "closed"]).optional(),
  productFormatItemId: z.coerce.number().int().positive().optional(),
  search: z.string().trim().max(100).optional(),
  type: prototypeType.optional(),
  priority: priority.optional(),
  /** Only for scope all. */
  requesterId: uuid.optional(),
  requestedFrom: z.iso.date().optional(),
  requestedTo: z.iso.date().optional(),
});
export type PrototypeQuery = z.infer<typeof prototypeQuery>;
export type PrototypeParams = z.input<typeof prototypeQuery>;

export const transitionInput = z
  .object({
    /** completed has its own endpoint: POST /:id/complete. */
    status: prototypeStatus.exclude(["pending", "completed"]),
    /** Required when declined; the service checks it. */
    declineReason: z.string().trim().min(1).max(2000).optional(),
  })
  .strict();
export type TransitionInput = z.infer<typeof transitionInput>;

export const formulationInput = z
  .object({
    /** null clears it. */
    baseType: name.nullish(),
    ingredientsInci: z.string().max(20000).optional(),
    mayContain: z.string().max(20000).optional(),
    composition: composition.optional(),
    resultPhotoKeys: z.array(z.string().min(1).max(512)).max(4).optional(),
    deltaE: z.number().min(0).max(999).optional(),
    resultNotes: z.string().max(20000).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field");
export type FormulationInput = z.infer<typeof formulationInput>;

export interface TargetLabels {
  undertone: string | null;
  season: string | null;
  hueMunsell: string | null;
  colorFamily: string | null;
  valueClass: string | null;
  chromaClass: string | null;
}

/** Pending is not a change: see requester and createdAt of the request. */
export interface PrototypeStatusChange {
  status: PrototypeStatus;
  /** null when the account was deleted. */
  actor: { name: string; role: Role | null } | null;
  createdAt: string;
}

export interface PrototypeRequest {
  id: string;
  type: PrototypeType;
  priority: Priority;
  description: string | null;
  brandNameNew: string | null;
  productNameNew: string | null;
  targetHex: string | null;
  productFormatItemId: number;
  formatItemName: string;
  /** null for older requests. */
  targetLabels: TargetLabels | null;
  autoName: string | null;
  status: PrototypeStatus;
  declineReason: string | null;
  requester: { id: string; name: string; role: Role | null };
  benchmark: { id: string; name: string; product: string; brand: string; formatItemName: string; hex: string } | null;
  baseType: string | null;
  ingredientsInci: string | null;
  /** Left out for roles without shade:viewComposition. */
  composition?: CompositionItem[] | null;
  resultNotes: string | null;
  createdAt: string;
  statusChanges: PrototypeStatusChange[];
}

export const nearestPrototypeQuery = nearestQuery.extend({
  stage: z.enum(["completed", "all"]).default("completed"),
});
export type NearestPrototypeQuery = z.infer<typeof nearestPrototypeQuery>;
export type NearestPrototypeParams = z.input<typeof nearestPrototypeQuery>;

export interface NearestPrototype {
  id: string;
  autoName: string | null;
  brandNameNew: string | null;
  productNameNew: string | null;
  formatItemName: string;
  targetHex: string;
  status: PrototypeStatus;
}

export interface PrototypeDetail extends PrototypeRequest {
  /** null for older requests. Shades deleted since then are left out. */
  targetMap: { name: string; viewMode: z.infer<typeof mappingView>; axisX: string | null; axisY: string | null; shades: Shade[] } | null;
  benchmarkPhotoUrls: string[];
  resultPhotos: { key: string; url: string }[];
}

export interface PrototypeCounts {
  all: number;
  pending: number;
  approved: number;
  formulating: number;
  closed: number;
}

export interface PrototypeList extends Page<PrototypeRequest> {
  /** counts ignore the status filter, formatCounts ignore the format filter. */
  counts: PrototypeCounts;
  formatCounts: { productFormatItemId: number; count: number }[];
  requesters: { id: string; name: string }[];
}
