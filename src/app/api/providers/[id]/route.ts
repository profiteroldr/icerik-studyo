import { getDb } from "@/lib/db";
import { encrypt } from "@/lib/crypto";
import { HttpError, intParam, json, route } from "@/lib/http";
import { clearModelCache } from "@/lib/providers";
import { getModelSettings, setSetting } from "@/lib/settings";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  const b = await req.json();
  const row = getDb().prepare("SELECT id FROM providers WHERE id = ?").get(id);
  if (!row) throw new HttpError(404, "Sağlayıcı bulunamadı.");
  if (typeof b.name === "string" && b.name.trim()) getDb().prepare("UPDATE providers SET name = ? WHERE id = ?").run(b.name.trim(), id);
  if (typeof b.base_url === "string" && b.base_url.trim()) {
    if (!/^https?:\/\//.test(b.base_url.trim())) throw new HttpError(400, "API adresi http(s):// ile başlamalı.");
    getDb().prepare("UPDATE providers SET base_url = ? WHERE id = ?").run(b.base_url.trim().replace(/\/+$/, ""), id);
  }
  if (typeof b.api_key === "string" && b.api_key.trim())
    getDb().prepare("UPDATE providers SET api_key_enc = ? WHERE id = ?").run(encrypt(b.api_key.trim()), id);
  clearModelCache();
  return json({ ok: true });
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  getDb().prepare("DELETE FROM providers WHERE id = ?").run(id);
  const ms = getModelSettings();
  if (ms.textProviderId === id) {
    setSetting("model.text.provider", null);
    setSetting("model.text.id", null);
  }
  if (ms.imageProviderId === id) {
    setSetting("model.image.provider", null);
    setSetting("model.image.id", null);
  }
  clearModelCache();
  return json({ ok: true });
});
