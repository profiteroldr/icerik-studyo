import { getDb } from "@/lib/db";
import { json, route } from "@/lib/http";
import { mapJob } from "@/lib/repo";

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
