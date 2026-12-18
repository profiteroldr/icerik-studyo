import { getDb } from "@/lib/db";
import { HttpError, json, route } from "@/lib/http";
import { fileInUse, getJob } from "@/lib/repo";
import { deleteDataFile } from "@/lib/storage";

/** Delete many archive items at once. Items still being generated are skipped. */
export const POST = route(async (req) => {
  const b = await req.json();
  const ids: number[] = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter((n: number) => Number.isInteger(n) && n > 0).slice(0, 500);
  if (!ids.length) throw new HttpError(400, "Silinecek içerik seçin.");
  const db = getDb();
  let deleted = 0;
  let skipped = 0;
  const files = new Set<string>();
  const del = db.prepare("DELETE FROM jobs WHERE id = ?");
  db.transaction(() => {
    for (const id of ids) {
      const j = getJob(id);
      if (!j) continue;
      if (j.status === "queued" || j.status === "running") {
        skipped++;
        continue;
      }
      del.run(id);
      deleted++;
      if (j.output_file) files.add(j.output_file);
      if (j.raw_file) files.add(j.raw_file);
    }
  })();
  // Remove files no remaining item uses (revisions/resizes may share the same image).
  for (const f of files) if (!fileInUse(f)) deleteDataFile(f);
  return json({ deleted, skipped });
});
