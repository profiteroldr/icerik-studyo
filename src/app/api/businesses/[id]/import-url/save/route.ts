import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { fillProductType, getAsset, getBusiness } from "@/lib/repo";
import { downloadImage } from "@/lib/productImport";
import { saveUpload } from "@/lib/storage";
import { analyzeAssets } from "@/lib/jobs";
import { getGenSettings } from "@/lib/settings";

type Ctx = { params: Promise<{ id: string }> };

/** Step 2: download the chosen images (edited data from the preview) into the library. */
export const POST = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  if (!getBusiness(id)) throw new HttpError(404, "İşletme bulunamadı.");
  const b = await req.json();
  const name = String(b.name ?? "").trim().slice(0, 200);
  const price = String(b.price ?? "").trim().slice(0, 40);
  const desc = String(b.description ?? "").replace(/\s+/g, " ").trim().slice(0, 500);
  const kind = "product";
  const urls: string[] = (Array.isArray(b.images) ? b.images : []).map(String).filter((u: string) => /^https?:\/\//.test(u)).slice(0, 8);
  if (!urls.length) throw new HttpError(400, "En az bir görsel seçin.");
  const created = [];
  const errors: string[] = [];
  for (const u of urls) {
    try {
      const buf = await downloadImage(u);
      const saved = await saveUpload(buf, kind, getGenSettings().enhance);
      // Name + price (+ user's text) become the description the text model reads.
      const description = [name, price && `Fiyat: ${price}`, desc].filter(Boolean).join(" – ").slice(0, 600);
      const info = getDb()
        .prepare(
          "INSERT INTO assets (business_id, kind, file, original_name, width, height, warning, description, analysis_status, source_url, base_description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        )
        .run(id, kind, saved.file, name.slice(0, 200) || "içe aktarılan", saved.width, saved.height, saved.warning, description, description ? "done" : "", String(b.url ?? "").slice(0, 500), description);
      fillProductType(Number(info.lastInsertRowid));
      created.push(getAsset(Number(info.lastInsertRowid))!);
    } catch (e) {
      errors.push(`${u.slice(0, 80)}: ${(e as Error).message}`);
    }
  }
  if (!created.length) throw new HttpError(400, "Görseller indirilemedi. " + errors.join(" | "));
  if (b.analyze) analyzeAssets(created.map((a) => a.id));
  return json({ assets: created.map((a) => (b.analyze ? { ...a, analysis_status: "pending" } : a)), errors });
});
