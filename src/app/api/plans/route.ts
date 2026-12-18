import { getDb } from "@/lib/db";
import { json, route } from "@/lib/http";

/**
 * Plans that can be reused: plans of content that was produced (done) or is waiting for approval.
 * Revisions/caption/resize children are skipped; each listed plan belongs to a "full" job.
 */
export const GET = route(async (req) => {
  const sp = new URL(req.url).searchParams;
  const bid = Number(sp.get("business_id")) || null;
  const q = (sp.get("q") ?? "").trim();
  const where = ["j.kind = 'full'", "j.plan IS NOT NULL", "j.status IN ('done','awaiting')"];
  const args: (string | number)[] = [];
  if (bid) {
    where.push("j.business_id = ?");
    args.push(bid);
  }
  if (q) {
    where.push("(j.plan LIKE ? OR j.caption LIKE ? OR j.note LIKE ?)");
    args.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const rows = getDb()
    .prepare(
      `SELECT j.id, j.business_id, b.name AS business_name, j.status, j.content_type, j.aspect, j.composition, j.text_mode,
              j.note, j.plan, j.caption, j.hashtags, j.output_file, j.rating, j.created_at
       FROM jobs j JOIN businesses b ON b.id = j.business_id
       WHERE ${where.join(" AND ")} ORDER BY j.id DESC LIMIT 60`
    )
    .all(...args) as Record<string, unknown>[];
  return json(
    rows.map((r) => ({
      ...r,
      plan: JSON.parse(String(r.plan)),
      hashtags: JSON.parse(String(r.hashtags || "[]")),
    }))
  );
});
