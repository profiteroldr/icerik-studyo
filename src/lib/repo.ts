import { getDb } from "./db";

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

/** Is this file still referenced by any job or asset (other than the excluded job)? */
export function fileInUse(file: string, excludeJobId?: number): boolean {
  const r = getDb()
    .prepare("SELECT 1 FROM jobs WHERE (output_file = ? OR raw_file = ?) AND id != ? LIMIT 1")
    .get(file, file, excludeJobId ?? -1);
  if (r) return true;
  return !!getDb().prepare("SELECT 1 FROM assets WHERE file = ? LIMIT 1").get(file);
}
