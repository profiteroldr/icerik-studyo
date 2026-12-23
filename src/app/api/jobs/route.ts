import { getDb } from "@/lib/db";
import { json, route } from "@/lib/http";
import { mapJob } from "@/lib/repo";
import { CONTENT_GROUPS, CONTENT_TYPES } from "@/lib/content";

export const GET = route(async (req) => {
  const sp = new URL(req.url).searchParams;
  const businessId = Number(sp.get("business_id")) || null;
  const limit = Math.min(Number(sp.get("limit")) || 48, 200);
  const offset = Math.max(Number(sp.get("offset")) || 0, 0);
  const status = sp.get("status");
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (businessId) {
    where.push("j.business_id = ?");
    args.push(businessId);
  }
  if (status === "done") where.push("j.status = 'done'");
  else if (status === "failed") where.push("j.status = 'failed'");
  else if (status === "awaiting") where.push("j.status = 'awaiting'");
  else if (status === "running") where.push("j.status IN ('queued','running')");
  // v16 filters
  const type = sp.get("type") ?? "";
  if (type.startsWith("g:")) {
    const g = CONTENT_GROUPS.find((x) => x.id === type.slice(2));
    if (g) {
      where.push(`j.content_type IN (${g.subs.map(() => "?").join(",")})`);
      args.push(...g.subs.map((x) => x.type));
    }
  } else if (CONTENT_TYPES.some((c) => c.id === type)) {
    where.push("j.content_type = ?");
    args.push(type);
  }
  const formatId = Number(sp.get("format_id")) || 0;
  if (formatId) {
    where.push("j.format_id = ?");
    args.push(formatId);
  }
  const mann = sp.get("mannequin_id");
  if (mann === "none") where.push("j.mannequin_id IS NULL");
  else if (Number(mann)) {
    where.push("j.mannequin_id = ?");
    args.push(Number(mann));
  }
  const rating = sp.get("rating");
  if (rating === "liked") where.push("j.rating = 1");
  else if (rating === "disliked") where.push("j.rating = -1");
  else if (rating === "none") where.push("j.rating IS NULL");
  const period = sp.get("period");
  if (period === "7") where.push("j.created_at >= datetime('now', '-7 days')");
  else if (period === "30") where.push("j.created_at >= datetime('now', '-30 days')");
  else if (period === "month") where.push("j.created_at >= datetime('now', 'start of month')");
  const kind = sp.get("kind");
  if (kind === "main") where.push("j.kind = 'full'");
  else if (kind === "derived") where.push("j.kind <> 'full'");
  const q = (sp.get("q") ?? "").trim();
  if (q) {
    where.push("(j.plan LIKE ? OR j.caption LIKE ? OR j.note LIKE ?)");
    args.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const rows = getDb()
    .prepare(`SELECT j.*, b.name AS business_name FROM jobs j JOIN businesses b ON b.id = j.business_id ${w} ORDER BY j.id DESC LIMIT ? OFFSET ?`)
    .all(...args, limit, offset) as (Parameters<typeof mapJob>[0] & { business_name: string })[];
  const total = (getDb().prepare(`SELECT COUNT(*) c FROM jobs j ${w}`).get(...args) as { c: number }).c;
  return json({ total, items: rows.map((r) => ({ ...mapJob(r), business_name: r.business_name })) });
});
