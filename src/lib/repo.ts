import { getDb } from "./db";
import { guessProductType } from "./content";

export type Business = {
  id: number;
  name: string;
  sector: string;
  description: string;
  phone: string;
  email: string;
  instagram: string;
  website: string;
  address: string;
  colors: string[];
  tone: string;
  audience: string;
  avoid: string;
  logo_asset_id: number | null;
  logo_position: string;
  font: string;
  style_summary: string;
  defaults: BusinessDefaults;
  created_at: string;
  updated_at: string;
};

/** System-stamped graphic elements (no AI). */
export type Extras = { price?: string; discount?: string; ribbon?: string; frame?: boolean };

export type BusinessDefaults = Partial<{
  content_type: string;
  aspect: string;
  text_mode: string;
  text_position: string;
  logo_mode: string;
  contact_mode: string;
  profile_id: number | null;
  auto_approve: boolean;
  composition: string;
  mannequin_id: number;
  styling: import("./content").Styling;
}>;

export type Asset = {
  id: number;
  business_id: number;
  kind: string;
  file: string;
  original_name: string;
  width: number;
  height: number;
  description: string;
  analysis_status: string;
  warning: string;
  source_url: string;
  base_description: string;
  wear_mode: string;
  product_type: string;
  default_pattern_id: number | null;
  created_at: string;
};

export type Plan = { headline: string; subtext: string; cta: string; image_prompt: string; caption: string; hashtags: string[] };

export type Job = {
  id: number;
  business_id: number;
  kind: "full" | "revise_image" | "caption" | "retext" | "resize";
  parent_id: number | null;
  status: "queued" | "running" | "awaiting" | "done" | "failed";
  step: string;
  content_type: string;
  aspect: string;
  logo_mode: string;
  contact_mode: string;
  logo_asset_id: number | null;
  text_mode: string;
  text_position: string;
  rating: number | null;
  auto_approve: number;
  profile_id: number | null;
  profile_name: string;
  composition: string;
  feedback_reasons: string[];
  qc: { ok: boolean; issues: string[] } | null;
  series_id: string | null;
  series_index: number | null;
  extra_story: number;
  plan_source: string;
  ref_job_id: number | null;
  extras: Extras;
  mannequin_id: number | null;
  styling: import("./content").Styling;
  type_ref: string;
  format_id: number | null;
  fidelity: string;
  text_rules: import("./content").TextRules;
  strict_retry: number;
  strict_retries: number;
  note: string;
  revise_note: string;
  asset_ids: number[];
  plan: Plan | null;
  caption: string;
  hashtags: string[];
  output_file: string | null;
  raw_file: string | null;
  error: string | null;
  cost: number;
  text_model: string;
  image_model: string;
  created_at: string;
  finished_at: string | null;
};

type RawBusiness = Omit<Business, "colors" | "defaults"> & { colors: string; defaults: string };
type RawJob = Omit<Job, "asset_ids" | "plan" | "hashtags" | "feedback_reasons" | "qc"> & {
  asset_ids: string;
  plan: string | null;
  hashtags: string;
  feedback_reasons: string;
  qc: string | null;
  extras: string;
  styling: string;
  text_rules: string;
};

function parseJson<T>(s: string | null, fallback: T): T {
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

export function mapBusiness(r: RawBusiness): Business {
  return { ...r, colors: parseJson<string[]>(r.colors, []), defaults: parseJson<BusinessDefaults>(r.defaults, {}) };
}

export function getBusiness(id: number): Business | null {
  const r = getDb().prepare("SELECT * FROM businesses WHERE id = ?").get(id) as RawBusiness | undefined;
  return r ? mapBusiness(r) : null;
}

export function listBusinesses(): Business[] {
  return (getDb().prepare("SELECT * FROM businesses ORDER BY name COLLATE NOCASE").all() as RawBusiness[]).map(mapBusiness);
}

export function getAsset(id: number): Asset | null {
  return (getDb().prepare("SELECT * FROM assets WHERE id = ?").get(id) as Asset | undefined) ?? null;
}

export function listAssets(businessId: number): Asset[] {
  return getDb().prepare("SELECT * FROM assets WHERE business_id = ? ORDER BY id DESC").all(businessId) as Asset[];
}

export function mapJob(r: RawJob): Job {
  return {
    ...r,
    asset_ids: parseJson<number[]>(r.asset_ids, []),
    plan: parseJson<Plan | null>(r.plan, null),
    hashtags: parseJson<string[]>(r.hashtags, []),
    feedback_reasons: parseJson<string[]>(r.feedback_reasons, []),
    qc: parseJson<Job["qc"]>(r.qc, null),
    extras: parseJson<Extras>(r.extras, {}),
    styling: parseJson<import("./content").Styling>(r.styling, {}),
    text_rules: parseJson<import("./content").TextRules>(r.text_rules, {}),
  };
}

export function getJob(id: number): Job | null {
  const r = getDb().prepare("SELECT * FROM jobs WHERE id = ?").get(id) as RawJob | undefined;
  return r ? mapJob(r) : null;
}

export function updateJob(id: number, fields: Partial<Record<keyof Job, unknown>>) {
  const keys = Object.keys(fields);
  if (!keys.length) return;
  const vals = keys.map((k) => {
    const v = (fields as Record<string, unknown>)[k];
    return Array.isArray(v) || (v && typeof v === "object") ? JSON.stringify(v) : v;
  });
  getDb()
    .prepare(`UPDATE jobs SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`)
    .run(...vals, id);
}

export type Mannequin = { id: number; name: string; description: string; notes: string; created_at: string };
export type MannequinImage = { id: number; mannequin_id: number; role: string; file: string; width: number; height: number; created_at: string };

export function getMannequin(id: number | null | undefined): Mannequin | null {
  if (!id) return null;
  return (getDb().prepare("SELECT * FROM mannequins WHERE id = ?").get(id) as Mannequin | undefined) ?? null;
}

const ROLE_ORDER = "CASE role WHEN 'face' THEN 1 WHEN 'full' THEN 2 WHEN 'turnaround' THEN 3 WHEN 'expressions' THEN 4 ELSE 5 END";

export function mannequinImages(id: number): MannequinImage[] {
  return getDb().prepare(`SELECT * FROM mannequin_images WHERE mannequin_id = ? ORDER BY ${ROLE_ORDER}, id`).all(id) as MannequinImage[];
}

/** Is this file still referenced by any job or asset (other than the excluded job)? */
export function fileInUse(file: string, excludeJobId?: number): boolean {
  const r = getDb()
    .prepare("SELECT 1 FROM jobs WHERE (output_file = ? OR raw_file = ?) AND id != ? LIMIT 1")
    .get(file, file, excludeJobId ?? -1);
  if (r) return true;
  if (getDb().prepare("SELECT 1 FROM mannequin_images WHERE file = ? LIMIT 1").get(file)) return true;
  if (getDb().prepare("SELECT 1 FROM type_examples WHERE file = ? LIMIT 1").get(file)) return true;
  if (getDb().prepare("SELECT 1 FROM patterns WHERE file = ? LIMIT 1").get(file)) return true;
  return !!getDb().prepare("SELECT 1 FROM assets WHERE file = ? LIMIT 1").get(file);
}

export type TypeExample = { id: number; business_id: number; content_type: string; file: string; width: number; height: number; created_at: string };
export type TypeGuide = {
  business_id: number;
  content_type: string;
  guide: string;
  guide_en: string;
  text_position: string;
  composition: string;
  example_count: number;
  updated_at: string;
};

export function listTypeExamples(businessId: number, contentType?: string): TypeExample[] {
  return (contentType
    ? getDb().prepare("SELECT * FROM type_examples WHERE business_id = ? AND content_type = ? ORDER BY id").all(businessId, contentType)
    : getDb().prepare("SELECT * FROM type_examples WHERE business_id = ? ORDER BY content_type, id").all(businessId)) as TypeExample[];
}

export function getTypeGuide(businessId: number, contentType: string): TypeGuide | null {
  return (getDb().prepare("SELECT * FROM type_guides WHERE business_id = ? AND content_type = ?").get(businessId, contentType) as TypeGuide | undefined) ?? null;
}

export function listTypeGuides(businessId: number): TypeGuide[] {
  return getDb().prepare("SELECT * FROM type_guides WHERE business_id = ?").all(businessId) as TypeGuide[];
}

/** Guess the product type from description/name once, if not set yet (no AI call). */
export function fillProductType(assetId: number) {
  const a = getAsset(assetId);
  if (!a || a.kind !== "product" || a.product_type) return;
  const t = guessProductType(`${a.description} ${a.original_name}`);
  if (t) getDb().prepare("UPDATE assets SET product_type = ?, wear_mode = ? WHERE id = ?").run(t, "auto", assetId);
}

export type Pattern = { id: number; name: string; category: string; description: string; file: string; width: number; height: number; created_at: string };
export function getPattern(id: number | null | undefined): Pattern | null {
  if (!id) return null;
  return (getDb().prepare("SELECT * FROM patterns WHERE id = ?").get(id) as Pattern | undefined) ?? null;
}
export function listPatterns(): Pattern[] {
  return getDb().prepare("SELECT * FROM patterns ORDER BY category, name").all() as Pattern[];
}

export type FormatSettings = {
  content_type: string;
  aspect: string;
  composition: string;
  text_mode: string;
  text_position: string;
  logo_mode: string;
  contact_mode: string;
  extras: { ribbon?: string; frame?: boolean };
  mannequin_id: number | null;
  styling: import("./content").Styling;
  extra_story: boolean;
  example_id: number | null;
};
export type Format = {
  id: number;
  business_id: number;
  name: string;
  settings: FormatSettings;
  text_rules: import("./content").TextRules;
  fidelity: string;
  strict_retry: number;
  created_at: string;
  updated_at: string;
};
type RawFormat = Omit<Format, "settings" | "text_rules"> & { settings: string; text_rules: string };
function mapFormat(r: RawFormat): Format {
  return { ...r, settings: parseJson<FormatSettings>(r.settings, {} as FormatSettings), text_rules: parseJson(r.text_rules, {}) };
}
export function getFormat(id: number | null | undefined): Format | null {
  if (!id) return null;
  const r = getDb().prepare("SELECT * FROM formats WHERE id = ?").get(id) as RawFormat | undefined;
  return r ? mapFormat(r) : null;
}
export function listFormats(businessId: number): Format[] {
  return (getDb().prepare("SELECT * FROM formats WHERE business_id = ? ORDER BY name COLLATE NOCASE").all(businessId) as RawFormat[]).map(mapFormat);
}
