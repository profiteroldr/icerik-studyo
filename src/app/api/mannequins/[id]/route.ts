import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { fileInUse, getMannequin, mannequinImages } from "@/lib/repo";
import { deleteDataFile } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  const m = getMannequin(id);
  if (!m) throw new HttpError(404, "Manken bulunamadı.");
  return json({ ...m, images: mannequinImages(id) });
});

export const PUT = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  if (!getMannequin(id)) throw new HttpError(404, "Manken bulunamadı.");
  const b = await req.json();
  const name = String(b.name ?? "").trim().slice(0, 60);
  if (!name) throw new HttpError(400, "Manken adı gerekli.");
  getDb()
    .prepare("UPDATE mannequins SET name = ?, description = ?, notes = ? WHERE id = ?")
    .run(name, String(b.description ?? "").replace(/\s+/g, " ").trim().slice(0, 800), String(b.notes ?? "").slice(0, 1000), id);
  return json({ ok: true });
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  const files = mannequinImages(id).map((i) => i.file);
  getDb().prepare("DELETE FROM mannequins WHERE id = ?").run(id);
  for (const f of files) if (!fileInUse(f)) deleteDataFile(f);
  return json({ ok: true });
});
