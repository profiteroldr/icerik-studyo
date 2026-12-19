import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { getBusiness, listTypeExamples, listTypeGuides } from "@/lib/repo";
import { saveUpload } from "@/lib/storage";
import { CONTENT_TYPES, TYPE_EXAMPLE_MAX } from "@/lib/content";

type Ctx = { params: Promise<{ id: string }> };

function payload(id: number) {
  return { examples: listTypeExamples(id), guides: listTypeGuides(id) };
}

export const GET = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  if (!getBusiness(id)) throw new HttpError(404, "İşletme bulunamadı.");
  return json(payload(id));
});

/** Upload example posts for one content type of this business. */
export const POST = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  if (!getBusiness(id)) throw new HttpError(404, "İşletme bulunamadı.");
  const form = await req.formData();
  const type = String(form.get("content_type") ?? "");
  if (!CONTENT_TYPES.some((t) => t.id === type)) throw new HttpError(400, "Geçersiz içerik türü.");
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) throw new HttpError(400, "Dosya seçilmedi.");
  if (listTypeExamples(id, type).length + files.length > TYPE_EXAMPLE_MAX)
    throw new HttpError(400, `Bir içerik türüne en fazla ${TYPE_EXAMPLE_MAX} örnek eklenebilir.`);
  for (const f of files) {
    const saved = await saveUpload(Buffer.from(await f.arrayBuffer()), "example", false);
    getDb()
      .prepare("INSERT INTO type_examples (business_id, content_type, file, width, height) VALUES (?, ?, ?, ?, ?)")
      .run(id, type, saved.file, saved.width, saved.height);
  }
  return json(payload(id));
});

/** Manually edit a type guide. Editing the Turkish text drops the auto English summary (it would be stale). */
export const PUT = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  if (!getBusiness(id)) throw new HttpError(404, "İşletme bulunamadı.");
  const b = (await req.json()) as { content_type?: string; guide?: string; text_position?: string; composition?: string };
  const type = String(b.content_type ?? "");
  if (!CONTENT_TYPES.some((t) => t.id === type)) throw new HttpError(400, "Geçersiz içerik türü.");
  const guide = String(b.guide ?? "").trim().slice(0, 1200);
  const db = getDb();
  const prev = db.prepare("SELECT guide, guide_en FROM type_guides WHERE business_id = ? AND content_type = ?").get(id, type) as
    | { guide: string; guide_en: string }
    | undefined;
  const guideEn = prev && prev.guide.trim() === guide ? prev.guide_en : "";
  db.prepare(
    `INSERT INTO type_guides (business_id, content_type, guide, guide_en, text_position, composition, example_count, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, datetime('now'))
     ON CONFLICT(business_id, content_type) DO UPDATE SET guide = excluded.guide, guide_en = excluded.guide_en,
       text_position = excluded.text_position, composition = excluded.composition, updated_at = datetime('now')`
  ).run(id, type, guide, guideEn, String(b.text_position ?? ""), String(b.composition ?? ""));
  return json(payload(id));
});
