import { getDb } from "@/lib/db";
import { HttpError, json, route } from "@/lib/http";
import { getPattern, listPatterns } from "@/lib/repo";
import { saveUpload } from "@/lib/storage";
import { guessPatternCategory, PATTERN_CATEGORIES } from "@/lib/content";

export const GET = route(async () => {
  const usage = new Map(
    (getDb().prepare("SELECT default_pattern_id AS id, COUNT(*) AS n FROM assets WHERE default_pattern_id IS NOT NULL GROUP BY 1").all() as { id: number; n: number }[]).map((r) => [r.id, r.n])
  );
  return json(listPatterns().map((p) => ({ ...p, default_for: usage.get(p.id) ?? 0 })));
});

/** Upload one or more pattern images; name/category guessed from the file name when not given. */
export const POST = route(async (req) => {
  const form = await req.formData();
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) throw new HttpError(400, "Dosya seçilmedi.");
  const reqCat = String(form.get("category") ?? "");
  const reqName = String(form.get("name") ?? "").trim();
  const created = [];
  for (const f of files) {
    const saved = await saveUpload(Buffer.from(await f.arrayBuffer()), "pattern", false);
    const base = f.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim();
    const name = (files.length === 1 && reqName ? reqName : base || "Kalıp").slice(0, 80);
    const category = PATTERN_CATEGORIES.some((c) => c.id === reqCat) ? reqCat : guessPatternCategory(name);
    const info = getDb()
      .prepare("INSERT INTO patterns (name, category, file, width, height) VALUES (?, ?, ?, ?, ?)")
      .run(name, category, saved.file, saved.width, saved.height);
    created.push(getPattern(Number(info.lastInsertRowid)));
  }
  return json(created);
});
