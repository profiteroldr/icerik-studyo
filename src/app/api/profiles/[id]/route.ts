import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { ensureSomeDefault, getProfileRow, profileFields, rememberProviderModels, setDefaultProfile } from "@/lib/profiles";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  if (!getProfileRow(id)) throw new HttpError(404, "Profil bulunamadı.");
  const b = await req.json();
  const f = profileFields(b);
  getDb()
    .prepare("UPDATE model_profiles SET name = ?, text_provider_id = ?, text_model = ?, image_provider_id = ?, image_model = ? WHERE id = ?")
    .run(f.name, f.text_provider_id, f.text_model, f.image_provider_id, f.image_model, id);
  rememberProviderModels(f);
  if (b.is_default) setDefaultProfile(id);
  return json({ ok: true });
});

/** Only marks as default. */
export const PATCH = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  if (!getProfileRow(id)) throw new HttpError(404, "Profil bulunamadı.");
  setDefaultProfile(id);
  return json({ ok: true });
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  getDb().prepare("DELETE FROM model_profiles WHERE id = ?").run(id);
  ensureSomeDefault();
  return json({ ok: true });
});
