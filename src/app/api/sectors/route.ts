import { getDb } from "@/lib/db";
import { HttpError, json, route } from "@/lib/http";
import { cleanSectorInput, getSector, listSectors, slugify } from "@/lib/sectors";

export const GET = route(async () => {
  const counts = getDb().prepare("SELECT sector_id, COUNT(*) c FROM businesses GROUP BY sector_id").all() as { sector_id: string; c: number }[];
  return json(listSectors().map((s) => ({ ...s, business_count: counts.find((c) => c.sector_id === s.id)?.c ?? 0 })));
});

/** New sector (user defined). */
export const POST = route(async (req) => {
  const d = cleanSectorInput(await req.json());
  if (!d.name) throw new HttpError(400, "Sektör adı gerekli.");
  let id = slugify(d.name);
  for (let i = 2; getSector(id); i++) id = `${slugify(d.name)}_${i}`;
  getDb()
    .prepare("INSERT INTO sectors (id, name, use_mannequin, use_patterns, categories, guide_tr, guide_en, builtin, sort) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 500)")
    .run(id, d.name, d.use_mannequin, d.use_patterns, JSON.stringify(d.categories), d.guide_tr, d.guide_en);
  return json(getSector(id));
});
