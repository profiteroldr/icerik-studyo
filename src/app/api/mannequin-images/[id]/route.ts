import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { fileInUse } from "@/lib/repo";
import { deleteDataFile } from "@/lib/storage";
import { MANNEQUIN_ROLES } from "@/lib/content";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  const { role } = await req.json();
  if (!MANNEQUIN_ROLES.some((r) => r.id === role)) throw new HttpError(400, "Geçersiz görsel rolü.");
  getDb().prepare("UPDATE mannequin_images SET role = ? WHERE id = ?").run(role, id);
  return json({ ok: true });
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  const row = getDb().prepare("SELECT file FROM mannequin_images WHERE id = ?").get(id) as { file: string } | undefined;
  if (!row) throw new HttpError(404, "Görsel bulunamadı.");
  getDb().prepare("DELETE FROM mannequin_images WHERE id = ?").run(id);
  if (!fileInUse(row.file)) deleteDataFile(row.file);
  return json({ ok: true });
});
