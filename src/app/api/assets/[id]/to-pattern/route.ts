import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { getAsset, getPattern } from "@/lib/repo";
import { guessPatternCategory } from "@/lib/content";

type Ctx = { params: Promise<{ id: string }> };

/** Move a product image (e.g. a skirt photo) to the shared pattern library; the file is reused. */
export const POST = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  const a = getAsset(id);
  if (!a || a.kind !== "product") throw new HttpError(404, "Ürün görseli bulunamadı.");
  const db = getDb();
  const name = (a.original_name || "Kalıp").replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim().slice(0, 80) || "Kalıp";
  const category = guessPatternCategory(`${a.description} ${a.original_name}`);
  const pid = Number(
    db.prepare("INSERT INTO patterns (name, category, file, width, height) VALUES (?, ?, ?, ?, ?)").run(name, category, a.file, a.width, a.height).lastInsertRowid
  );
  db.prepare("DELETE FROM assets WHERE id = ?").run(id);
  return json(getPattern(pid));
});
