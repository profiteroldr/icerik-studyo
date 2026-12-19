import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { fileInUse } from "@/lib/repo";
import { deleteDataFile } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  const db = getDb();
  const row = db.prepare("SELECT file FROM type_examples WHERE id = ?").get(id) as { file: string } | undefined;
  if (!row) throw new HttpError(404, "Örnek bulunamadı.");
  db.prepare("DELETE FROM type_examples WHERE id = ?").run(id);
  if (!fileInUse(row.file)) deleteDataFile(row.file);
  return json({ ok: true });
});
