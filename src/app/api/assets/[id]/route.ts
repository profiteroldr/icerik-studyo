import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { fileInUse, getAsset } from "@/lib/repo";
import { WEAR_MODES } from "@/lib/content";
import { deleteDataFile } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  const a = getAsset(id);
  if (!a) throw new HttpError(404, "Görsel bulunamadı.");
  getDb().prepare("UPDATE businesses SET logo_asset_id = NULL WHERE logo_asset_id = ?").run(id);
  getDb().prepare("DELETE FROM assets WHERE id = ?").run(id);
  if (!fileInUse(a.file)) deleteDataFile(a.file);
  return json({ ok: true });
});

export const PATCH = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  const a = getAsset(id);
  if (!a) throw new HttpError(404, "Görsel bulunamadı.");
  const b = await req.json();
  if ("wear_mode" in b) {
    if (!WEAR_MODES.some((m) => m.id === b.wear_mode)) throw new HttpError(400, "Geçersiz kullanım şekli.");
    getDb().prepare("UPDATE assets SET wear_mode = ? WHERE id = ?").run(b.wear_mode, id);
  }
  if ("description" in b) {
    const desc = String(b.description ?? "").replace(/\s+/g, " ").trim().slice(0, 600);
    getDb().prepare("UPDATE assets SET description = ?, analysis_status = ? WHERE id = ?").run(desc, desc ? "done" : "", id);
  }
  return json(getAsset(id));
});
