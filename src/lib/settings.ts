import { DEFAULT_MANNEQUIN_PROMPTS, type MannequinPromptKey } from "./mannequinPrompts";
import { getDb } from "./db";
import { CONTENT_TYPES, ContentType, DEFAULT_SYSTEM_PROMPT, DEFAULT_TYPE_PROMPTS } from "./content";

export function getSetting(key: string): string | null {
  const row = getDb().prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function setSetting(key: string, value: string | null) {
  if (value === null) getDb().prepare("DELETE FROM settings WHERE key = ?").run(key);
  else
    getDb()
      .prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
      .run(key, value);
}

export type ModelSettings = {
  textProviderId: number | null;
  textModel: string;
  imageProviderId: number | null;
  imageModel: string;
  profileId: number | null;
  profileName: string;
};

export type ProfileRow = {
  id: number;
  name: string;
  text_provider_id: number | null;
  text_model: string;
  image_provider_id: number | null;
  image_model: string;
  is_default: number;
  created_at: string;
};

export function listProfiles(): ProfileRow[] {
  return getDb().prepare("SELECT * FROM model_profiles ORDER BY is_default DESC, name COLLATE NOCASE").all() as ProfileRow[];
}

export function getProfileRow(id: number | null | undefined): ProfileRow | null {
  if (!id) return null;
  return (getDb().prepare("SELECT * FROM model_profiles WHERE id = ?").get(id) as ProfileRow | undefined) ?? null;
}

export function defaultProfileRow(): ProfileRow | null {
  return (getDb().prepare("SELECT * FROM model_profiles ORDER BY is_default DESC, id LIMIT 1").get() as ProfileRow | undefined) ?? null;
}

/** Models of the given profile, falling back to the default profile. */
export function getModelSettings(profileId?: number | null): ModelSettings {
  const p = getProfileRow(profileId) ?? defaultProfileRow();
  if (!p) return { textProviderId: null, textModel: "", imageProviderId: null, imageModel: "", profileId: null, profileName: "" };
  return {
    textProviderId: p.text_provider_id,
    textModel: p.text_model,
    imageProviderId: p.image_provider_id,
    imageModel: p.image_model,
    profileId: p.id,
    profileName: p.name,
  };
}

export function getMannequinPrompts(): Record<MannequinPromptKey, string> {
  const out = {} as Record<MannequinPromptKey, string>;
  for (const k of Object.keys(DEFAULT_MANNEQUIN_PROMPTS) as MannequinPromptKey[]) out[k] = getSetting(`prompt.mannequin.${k}`) ?? DEFAULT_MANNEQUIN_PROMPTS[k];
  return out;
}

export function getPrompts() {
  const types = {} as Record<ContentType, string>;
  for (const t of CONTENT_TYPES) types[t.id] = getSetting(`prompt.type.${t.id}`) ?? DEFAULT_TYPE_PROMPTS[t.id];
  return { system: getSetting("prompt.system") ?? DEFAULT_SYSTEM_PROMPT, types };
}

export type GenSettings = {
  reasoning: "low" | "default";
  sendImages: boolean;
  imageSize: "1K" | "2K";
  qc: boolean;
  enhance: boolean;
  styleImage: boolean;
  formatRetry: boolean;
};

export function getGenSettings(): GenSettings {
  return {
    reasoning: getSetting("gen.reasoning") === "default" ? "default" : "low",
    sendImages: getSetting("gen.sendImages") === "1",
    imageSize: getSetting("gen.imageSize") === "2K" ? "2K" : "1K",
    qc: getSetting("gen.qc") !== "0",
    enhance: getSetting("gen.enhance") !== "0",
    styleImage: getSetting("gen.styleImage") !== "0",
    formatRetry: getSetting("gen.formatRetry") !== "0",
  };
}
