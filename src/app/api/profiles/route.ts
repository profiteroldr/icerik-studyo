import { getDb } from "@/lib/db";
import { json, route } from "@/lib/http";
import { ensureSomeDefault, profileFields, profilesView, rememberProviderModels, setDefaultProfile } from "@/lib/profiles";

export const GET = route(async () => json(profilesView()));

export const POST = route(async (req) => {
  const b = await req.json();
  const f = profileFields(b);
  const info = getDb()
    .prepare("INSERT INTO model_profiles (name, text_provider_id, text_model, image_provider_id, image_model) VALUES (?, ?, ?, ?, ?)")
    .run(f.name, f.text_provider_id, f.text_model, f.image_provider_id, f.image_model);
  const id = Number(info.lastInsertRowid);
  rememberProviderModels(f);
  if (b.is_default) setDefaultProfile(id);
  ensureSomeDefault();
  return json({ id });
});
