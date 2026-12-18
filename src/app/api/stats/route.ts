import { getDb } from "@/lib/db";
import { json, route } from "@/lib/http";

export const GET = route(async () => {
  const db = getDb();
  const month = db
    .prepare("SELECT COUNT(*) n, COALESCE(SUM(cost),0) cost FROM jobs WHERE status='done' AND strftime('%Y-%m', created_at) = strftime('%Y-%m','now')")
    .get() as { n: number; cost: number };
  const total = db.prepare("SELECT COUNT(*) n, COALESCE(SUM(cost),0) cost FROM jobs WHERE status='done'").get() as { n: number; cost: number };
  // Costs come from the usage log (every AI call, analyses included).
  const monthCost = (db.prepare("SELECT COALESCE(SUM(cost),0) c FROM usage_log WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m','now')").get() as { c: number }).c;
  const totalCost = (db.prepare("SELECT COALESCE(SUM(cost),0) c FROM usage_log").get() as { c: number }).c;
  const analysis = 0;
  month.cost = monthCost;
  total.cost = totalCost - analysis;
  const byProfile = db
    .prepare(
      "SELECT CASE WHEN profile_name = '' THEN 'Belirsiz' ELSE profile_name END AS name, COUNT(*) n, COALESCE(SUM(cost),0) cost FROM jobs WHERE status='done' AND strftime('%Y-%m', created_at) = strftime('%Y-%m','now') GROUP BY 1 ORDER BY cost DESC"
    )
    .all() as { name: string; n: number; cost: number }[];
  return json({ month, total: { ...total, cost: total.cost + analysis }, analysis, byProfile });
});
