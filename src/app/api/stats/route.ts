import { getDb } from "@/lib/db";
import { json, route } from "@/lib/http";

export const GET = route(async () => {
  const db = getDb();
  const month = db
    .prepare("SELECT COUNT(*) n, COALESCE(SUM(cost),0) cost FROM jobs WHERE status='done' AND strftime('%Y-%m', created_at) = strftime('%Y-%m','now')")
    .get() as { n: number; cost: number };
  const total = db.prepare("SELECT COUNT(*) n, COALESCE(SUM(cost),0) cost FROM jobs WHERE status='done'").get() as { n: number; cost: number };
  return json({ month, total });
});
