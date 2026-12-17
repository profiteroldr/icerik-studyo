import { getDb } from "./db";
import { HttpError } from "./http";
import { getProfileRow, listProfiles } from "./settings";

type ProviderLite = { id: number; name: string };

export function profilesView() {
  const providers = getDb().prepare("SELECT id, name FROM providers").all() as ProviderLite[];
  const name = (id: number | null) => providers.find((p) => p.id === id)?.name ?? null;
  return listProfiles().map((p) => ({
    ...p,
    is_default: !!p.is_default,
    text_provider_name: name(p.text_provider_id),
    image_provider_name: name(p.image_provider_id),
    missing: !p.text_provider_id || !p.image_provider_id || !p.text_model || !p.image_model,
  }));
}

export function profileFields(b: Record<string, unknown>) {
  const name = String(b.name ?? "").trim().slice(0, 80);
  if (!name) throw new HttpError(400, "Profil adı gerekli.");
  const pid = (v: unknown) => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    if (!getDb().prepare("SELECT 1 FROM providers WHERE id = ?").get(n)) throw new HttpError(400, "Sağlayıcı bulunamadı.");
    return n;
  };
  return {
    name,
    text_provider_id: pid(b.text_provider_id),
    text_model: String(b.text_model ?? "").trim().slice(0, 200),
    image_provider_id: pid(b.image_provider_id),
    image_model: String(b.image_model ?? "").trim().slice(0, 200),
  };
}

/** Each provider remembers the last models chosen with it. */
export function rememberProviderModels(f: ReturnType<typeof profileFields>) {
  const db = getDb();
  if (f.text_provider_id && f.text_model) db.prepare("UPDATE providers SET last_text_model = ? WHERE id = ?").run(f.text_model, f.text_provider_id);
  if (f.image_provider_id && f.image_model) db.prepare("UPDATE providers SET last_image_model = ? WHERE id = ?").run(f.image_model, f.image_provider_id);
}

export function setDefaultProfile(id: number) {
  const db = getDb();
  db.prepare("UPDATE model_profiles SET is_default = CASE WHEN id = ? THEN 1 ELSE 0 END").run(id);
}

export function ensureSomeDefault() {
  const db = getDb();
  const has = db.prepare("SELECT 1 FROM model_profiles WHERE is_default = 1").get();
  if (!has) {
    const first = db.prepare("SELECT id FROM model_profiles ORDER BY id LIMIT 1").get() as { id: number } | undefined;
    if (first) setDefaultProfile(first.id);
  }
}

export { getProfileRow };
