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
};

export function getModelSettings(): ModelSettings {
  const num = (k: string) => {
    const v = getSetting(k);
    return v ? Number(v) : null;
  };
  return {
    textProviderId: num("model.text.provider"),
    textModel: getSetting("model.text.id") ?? "",
    imageProviderId: num("model.image.provider"),
    imageModel: getSetting("model.image.id") ?? "",
  };
}

export function getPrompts() {
  const types = {} as Record<ContentType, string>;
  for (const t of CONTENT_TYPES) types[t.id] = getSetting(`prompt.type.${t.id}`) ?? DEFAULT_TYPE_PROMPTS[t.id];
  return { system: getSetting("prompt.system") ?? DEFAULT_SYSTEM_PROMPT, types };
}

export type GenSettings = { reasoning: "low" | "default"; sendImages: boolean; imageSize: "1K" | "2K" };

export function getGenSettings(): GenSettings {
  return {
    reasoning: getSetting("gen.reasoning") === "default" ? "default" : "low",
    sendImages: getSetting("gen.sendImages") === "1",
    imageSize: getSetting("gen.imageSize") === "2K" ? "2K" : "1K",
  };
}
