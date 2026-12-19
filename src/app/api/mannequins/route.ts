import { getDb } from "@/lib/db";
import { HttpError, json, route } from "@/lib/http";

export const GET = route(async () => {
  const rows = getDb()
    .prepare(
      `SELECT m.*, (SELECT COUNT(*) FROM mannequin_images i WHERE i.mannequin_id = m.id) image_count,
        (SELECT file FROM mannequin_images i WHERE i.mannequin_id = m.id
          ORDER BY CASE role WHEN 'face' THEN 1 WHEN 'full' THEN 2 ELSE 3 END, id LIMIT 1) cover,
        (SELECT COUNT(*) FROM jobs j WHERE j.mannequin_id = m.id AND j.status = 'done') job_count
       FROM mannequins m ORDER BY m.name COLLATE NOCASE`
    )
    .all();
  return json(rows);
});

export const POST = route(async (req) => {
  const b = await req.json();
  const name = String(b.name ?? "").trim().slice(0, 60);
  if (!name) throw new HttpError(400, "Manken adı gerekli.");
  const info = getDb().prepare("INSERT INTO mannequins (name, notes) VALUES (?, ?)").run(name, String(b.notes ?? "").slice(0, 1000));
  return json({ id: Number(info.lastInsertRowid) });
});
