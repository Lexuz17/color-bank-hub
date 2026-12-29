import {
  type ClassificationConfig,
  type ClassRule,
  type ColorModel,
  type ConfigInput,
  classifyColor,
  type Range,
  type RuleGroup,
  rangeKeys,
  type SubRule,
  scaleMax,
} from "@color-bank-hub/contracts/color-classification";
import { season, undertone } from "@color-bank-hub/contracts/common";
import { fail } from "#api/core/errors.js";
import { db, type Executor } from "#api/lib/db.js";
import * as repository from "#api/repositories/classification-config-repository.js";
import { updateShadeLabels } from "#api/services/shade-service.js";

export async function findActiveOrNull(productFormatItemId: number) {
  const row = await repository.findActiveConfig(productFormatItemId);
  return row ? (row.config as ClassificationConfig) : null;
}

export async function findActive(productFormatItemId: number) {
  const config = await findActiveOrNull(productFormatItemId);
  if (!config) fail("NOT_FOUND", "No active classification config for this format", "CONFIG_NOT_FOUND");
  return config;
}

export async function listVersions(productFormatId: number) {
  if (!(await repository.findFormat(productFormatId))) fail("NOT_FOUND", "Category not found", "FORMAT_NOT_FOUND");
  return repository.listVersions(productFormatId);
}

type RangeKey = (typeof rangeKeys)[number];

/** A range left out, or one over the whole scale, accepts every color. */
function acceptsAll(range: Range | undefined, key: RangeKey, model: ColorModel) {
  return !range || (range.min <= 0 && range.max >= scaleMax(key, model));
}

function isInside(range: Range, limit: Range, key: RangeKey) {
  if (key !== "hue") return range.min >= limit.min && range.max <= limit.max;
  // Hue may wrap past 0°: compare as degrees from the start of the limit.
  const degrees = (from: number, to: number) => (to - from + 360) % 360;
  return degrees(limit.min, range.min) + degrees(range.min, range.max) <= degrees(limit.min, limit.max);
}

/** Undertone and season are database enums: their cut-offs can change, their names cannot. */
function checkFixedLabels(group: "undertone" | "season", rules: ClassRule[], allowed: readonly string[]) {
  const unknown = rules.find((rule) => !allowed.includes(rule.label));
  if (unknown) fail("BUSINESS_RULE", `"${unknown.label}" is not a valid ${group}. Use: ${allowed.join(", ")}`, "INVALID_LABEL");
}

function checkEveryShadeGetsFamily({ model, rules }: RuleGroup) {
  const last = rules.at(-1);
  if (rangeKeys.every((key) => acceptsAll(last?.[key], key, model))) return;
  const message = "The last color family rule must cover every hue, lightness and saturation, so every shade gets a family";
  fail("BUSINESS_RULE", message, "CATCH_ALL_REQUIRED");
}

function checkSubsHaveFamily(subs: SubRule[], { rules }: RuleGroup) {
  const orphan = subs.find((sub) => !rules.some((rule) => rule.label === sub.family));
  if (orphan) fail("BUSINESS_RULE", `Sub "${orphan.label}" belongs to "${orphan.family}", which is not a color family`, "UNKNOWN_FAMILY");
}

/** A sub only sees shades already in its family, so a range outside the family would never match. */
function checkSubInsideFamily(sub: SubRule, { model, rules }: RuleGroup) {
  const parents = rules.filter((rule) => rule.label === sub.family);
  const outside = rangeKeys.find((key) => {
    const range = sub[key];
    if (!range || acceptsAll(range, key, model)) return false;
    return !parents.some((parent) => {
      const limit = parent[key];
      return !limit || acceptsAll(limit, key, model) || isInside(range, limit, key);
    });
  });
  if (outside) fail("BUSINESS_RULE", `Sub "${sub.label}" has a ${outside} range outside its family "${sub.family}"`, "SUB_OUTSIDE_FAMILY");
}

function checkRules(config: ClassificationConfig) {
  const subs = config.colorSub ?? [];
  checkFixedLabels("undertone", config.undertone.rules, undertone.options);
  checkFixedLabels("season", config.season.rules, season.options);
  checkEveryShadeGetsFamily(config.colorFamily);
  checkSubsHaveFamily(subs, config.colorFamily);
  for (const sub of subs) checkSubInsideFamily(sub, config.colorFamily);
}

function reclassify(tx: Executor, productFormatId: number, config: ClassificationConfig) {
  return updateShadeLabels(tx, productFormatId, (hex) => classifyColor(hex, config));
}

export async function createVersion(input: ConfigInput, actorId: string) {
  if (!(await repository.findFormat(input.productFormatId))) fail("NOT_FOUND", "Category not found", "FORMAT_NOT_FOUND");
  checkRules(input.config);
  return db.transaction(async (tx) => {
    const row = await repository.createActiveVersion(tx, input, actorId);
    await reclassify(tx, input.productFormatId, input.config);
    return row;
  });
}

/** Rollback to an older version. Versions are never edited. */
export async function activate(id: string, actorId: string) {
  const version = await repository.findVersion(id);
  if (!version) fail("NOT_FOUND", "Config version not found", "CONFIG_NOT_FOUND");
  if (version.isActive) fail("CONFLICT", "This version is already active", "ALREADY_ACTIVE");
  return db.transaction(async (tx) => {
    const row = await repository.activateVersion(tx, version, actorId);
    await reclassify(tx, version.productFormatId, version.config as ClassificationConfig);
    return row;
  });
}
