import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { getMannequin, mannequinImages } from "@/lib/repo";
import { saveUpload } from "@/lib/storage";
import { MANNEQUIN_ROLES } from "@/lib/content";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  if (!getMannequin(id)) throw new HttpError(404, "Manken bulunamadı.");
  const form = await req.formData();
  const role = String(form.get("role") ?? "other");
  if (!MANNEQUIN_ROLES.some((r) => r.id === role)) throw new HttpError(400, "Geçersiz görsel rolü.");
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) throw new HttpError(400, "Dosya seçilmedi.");
  if (mannequinImages(id).length + files.length > 8) throw new HttpError(400, "Bir mankene en fazla 8 görsel eklenebilir (üretimde en fazla 4'ü kullanılır).");
  for (const f of files) {
    const saved = await saveUpload(Buffer.from(await f.arrayBuffer()), "model", false);
    getDb()
      .prepare("INSERT INTO mannequin_images (mannequin_id, role, file, width, height) VALUES (?, ?, ?, ?, ?)")
      .run(id, role, saved.file, saved.width, saved.height);
  }
  return json(mannequinImages(id));
});
