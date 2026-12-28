import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { fileInUse, fillProductType, getAsset, getPattern } from "@/lib/repo";
import { PRODUCT_TYPES, usesFor } from "@/lib/content";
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
  if ("product_type" in b) {
    const t = String(b.product_type ?? "");
    if (t && !PRODUCT_TYPES.some((x) => x.id === t)) throw new HttpError(400, "Geçersiz ürün tipi.");
    // Keep the use only if it belongs to the new type; otherwise take the type's first use.
    const keep = usesFor(t).some((u) => u.id === a.wear_mode);
    getDb().prepare("UPDATE assets SET product_type = ?, wear_mode = ? WHERE id = ?").run(t, keep ? a.wear_mode : "auto", id);
  }
  if ("category" in b) {
    getDb().prepare("UPDATE assets SET category = ? WHERE id = ?").run(String(b.category ?? "").trim().slice(0, 60), id);
  }
  if ("wear_mode" in b) {
    const cur = getAsset(id)!;
    const w = String(b.wear_mode ?? "");
    if (w !== "auto" && !usesFor(cur.product_type).some((u) => u.id === w)) throw new HttpError(400, "Bu ürün tipi için geçersiz kullanım şekli.");
    getDb().prepare("UPDATE assets SET wear_mode = ? WHERE id = ?").run(w, id);
  }
  if ("default_pattern_id" in b) {
    const pid = b.default_pattern_id == null || b.default_pattern_id === "" ? null : Number(b.default_pattern_id);
    if (pid !== null && !getPattern(pid)) throw new HttpError(400, "Kalıp bulunamadı.");
    getDb().prepare("UPDATE assets SET default_pattern_id = ? WHERE id = ?").run(pid, id);
  }
  if ("description" in b) {
    const desc = String(b.description ?? "").replace(/\s+/g, " ").trim().slice(0, 600);
    getDb().prepare("UPDATE assets SET description = ?, analysis_status = ? WHERE id = ?").run(desc, desc ? "done" : "", id);
    fillProductType(id);
  }
  return json(getAsset(id));
});
