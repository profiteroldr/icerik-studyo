import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { getBusiness, listFormats } from "@/lib/repo";
import { saveUpload } from "@/lib/storage";
import { CONTENT_TYPES, nearestAspect } from "@/lib/content";
import { analyzeFormatsLater } from "@/lib/formatAnalysis";

type Ctx = { params: Promise<{ id: string }> };
const MAX_FORMATS = 30;

export const GET = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  if (!getBusiness(id)) throw new HttpError(404, "İşletme bulunamadı.");
  return json(listFormats(id));
});

/** Upload example posts – each becomes a format and is analyzed once in the background. */
export const POST = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  if (!getBusiness(id)) throw new HttpError(404, "İşletme bulunamadı.");
  const form = await req.formData();
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) throw new HttpError(400, "Dosya seçilmedi.");
  if (listFormats(id).length + files.length > MAX_FORMATS) throw new HttpError(400, `Bir işletmeye en fazla ${MAX_FORMATS} format eklenebilir.`);
  const db = getDb();
  const ids: number[] = [];
  let n = listFormats(id).length;
  for (const f of files) {
    const saved = await saveUpload(Buffer.from(await f.arrayBuffer()), "format", false);
    n += 1;
    const info = db
      .prepare("INSERT INTO formats (business_id, name, file, width, height, content_type, aspect, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')")
      .run(id, `Format ${n}`, saved.file, saved.width, saved.height, CONTENT_TYPES[0].id, nearestAspect(saved.width, saved.height));
    ids.push(Number(info.lastInsertRowid));
  }
  analyzeFormatsLater(ids);
  return json(listFormats(id));
});
