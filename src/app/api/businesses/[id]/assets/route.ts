import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { ASSET_KINDS, isOneOf } from "@/lib/content";
import { fillProductType, getAsset, getBusiness } from "@/lib/repo";
import { saveUpload } from "@/lib/storage";
import { analyzeAssets } from "@/lib/jobs";
import { getGenSettings } from "@/lib/settings";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  const b = getBusiness(id);
  if (!b) throw new HttpError(404, "İşletme bulunamadı.");
  const form = await req.formData();
  const kind = form.get("kind");
  if (!isOneOf(ASSET_KINDS, kind)) throw new HttpError(400, "Geçersiz görsel türü.");
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) throw new HttpError(400, "Dosya seçilmedi.");
  const created = [];
  for (const file of files) {
    let saved;
    try {
      saved = await saveUpload(Buffer.from(await file.arrayBuffer()), kind, getGenSettings().enhance);
    } catch (e) {
      throw new HttpError(400, `${file.name}: ${(e as Error).message}`);
    }
    const info = getDb()
      .prepare("INSERT INTO assets (business_id, kind, file, original_name, width, height, warning) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(id, kind, saved.file, file.name.slice(0, 200), saved.width, saved.height, saved.warning);
    fillProductType(Number(info.lastInsertRowid));
    created.push(getAsset(Number(info.lastInsertRowid)));
  }
  // First logo becomes the business logo automatically.
  if (kind === "logo" && !b.logo_asset_id && created[0])
    getDb().prepare("UPDATE businesses SET logo_asset_id = ? WHERE id = ?").run(created[0].id, id);
  const analyze = kind === "product";
  if (analyze) analyzeAssets(created.filter((a) => !!a).map((a) => a!.id));
  return json(created.map((a) => (a ? { ...a, analysis_status: analyze ? "pending" : a.analysis_status } : a)));
});
