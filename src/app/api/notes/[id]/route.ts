import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  const b = await req.json();
  const title = String(b.title ?? "").trim().slice(0, 80);
  const body = String(b.body ?? "").trim().slice(0, 4000);
  if (!title || !body) throw new HttpError(400, "Ad ve not metni gerekli.");
  getDb().prepare("UPDATE notes SET title = ?, body = ? WHERE id = ?").run(title, body, id);
  return json({ ok: true });
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  getDb().prepare("DELETE FROM notes WHERE id = ?").run(intParam((await params).id));
  return json({ ok: true });
});
