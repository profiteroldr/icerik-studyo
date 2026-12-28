import { getDb } from "@/lib/db";
import { HttpError, json, route } from "@/lib/http";
import { BUILTIN_SECTORS, cleanSectorInput, getSector } from "@/lib/sectors";

type Ctx = { params: Promise<{ id: string }> };

/** Edit a sector; { reset: true } restores a built-in sector's original text. */
export const PUT = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const cur = getSector(id);
  if (!cur) throw new HttpError(404, "Sektör bulunamadı.");
  const b = await req.json();
  const seed = BUILTIN_SECTORS.find((s) => s.id === id);
  const d = b.reset && seed ? { ...seed } : cleanSectorInput(b);
  if (!d.name) throw new HttpError(400, "Sektör adı gerekli.");
  getDb()
    .prepare("UPDATE sectors SET name = ?, use_mannequin = ?, use_patterns = ?, categories = ?, guide_tr = ?, guide_en = ? WHERE id = ?")
    .run(d.name, d.use_mannequin, d.use_patterns, JSON.stringify(d.categories), d.guide_tr, d.guide_en, id);
  return json(getSector(id));
});

/** Delete a user-defined sector; its businesses move to "Genel". */
export const DELETE = route<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  const cur = getSector(id);
  if (!cur) throw new HttpError(404, "Sektör bulunamadı.");
  if (cur.builtin) throw new HttpError(400, "Hazır sektörler silinemez; düzenleyebilir ya da varsayılana döndürebilirsin.");
  const db = getDb();
  db.transaction(() => {
    db.prepare("UPDATE businesses SET sector_id = 'genel' WHERE sector_id = ?").run(id);
    db.prepare("DELETE FROM sectors WHERE id = ?").run(id);
  })();
  return json({ ok: true });
});
