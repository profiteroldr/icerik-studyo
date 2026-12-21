import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { fileInUse, getPattern } from "@/lib/repo";
import { deleteDataFile } from "@/lib/storage";
import { PATTERN_CATEGORIES } from "@/lib/content";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  const p = getPattern(id);
  if (!p) throw new HttpError(404, "Kalıp bulunamadı.");
  const b = (await req.json()) as { name?: string; category?: string; description?: string };
  const name = String(b.name ?? p.name).trim().slice(0, 80) || p.name;
  const category = PATTERN_CATEGORIES.some((c) => c.id === b.category) ? String(b.category) : p.category;
  const description = String(b.description ?? p.description).replace(/\s+/g, " ").trim().slice(0, 400);
  getDb().prepare("UPDATE patterns SET name = ?, category = ?, description = ? WHERE id = ?").run(name, category, description, id);
  return json(getPattern(id));
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  const p = getPattern(id);
  if (!p) throw new HttpError(404, "Kalıp bulunamadı.");
  const db = getDb();
  db.prepare("UPDATE assets SET default_pattern_id = NULL WHERE default_pattern_id = ?").run(id);
  db.prepare("DELETE FROM patterns WHERE id = ?").run(id);
  if (!fileInUse(p.file)) deleteDataFile(p.file);
  return json({ ok: true });
});
