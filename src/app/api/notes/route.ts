import { getDb } from "@/lib/db";
import { HttpError, json, route } from "@/lib/http";
import { getBusiness } from "@/lib/repo";

export const GET = route(async (req) => {
  const bid = Number(new URL(req.url).searchParams.get("business_id")) || null;
  const rows = getDb()
    .prepare("SELECT * FROM notes WHERE business_id IS NULL OR business_id = ? ORDER BY title COLLATE NOCASE")
    .all(bid ?? -1);
  return json(rows);
});

export const POST = route(async (req) => {
  const b = await req.json();
  const title = String(b.title ?? "").trim().slice(0, 80);
  const body = String(b.body ?? "").trim().slice(0, 4000);
  if (!title) throw new HttpError(400, "Not için bir ad girin.");
  if (!body) throw new HttpError(400, "Kaydedilecek not boş.");
  const bid = b.business_id ? Number(b.business_id) : null;
  if (bid && !getBusiness(bid)) throw new HttpError(400, "İşletme bulunamadı.");
  const info = getDb().prepare("INSERT INTO notes (business_id, title, body) VALUES (?, ?, ?)").run(bid, title, body);
  return json({ id: Number(info.lastInsertRowid) });
});
