import { getDb } from "@/lib/db";
import { json, route } from "@/lib/http";

type Row = Record<string, number | string | null>;

/**
 * Usage statistics for a period (local dates, from/to inclusive).
 * "İçerik" = completed AI-generated images (new content + revisions).
 * Free derivatives (text re-stamp, other sizes) are counted separately.
 */
export const GET = route(async (req) => {
  const sp = new URL(req.url).searchParams;
  const tz = Math.max(-840, Math.min(840, Number(sp.get("tz")) || 0)); // minutes east of UTC
  const from = /^\d{4}-\d{2}-\d{2}$/.test(sp.get("from") ?? "") ? sp.get("from")! : "0000-01-01";
  const to = /^\d{4}-\d{2}-\d{2}$/.test(sp.get("to") ?? "") ? sp.get("to")! : "9999-12-31";
  const bid = Number(sp.get("business_id")) || null;
  const day = `date(datetime(created_at, '${tz >= 0 ? "+" : ""}${tz} minutes'))`;
  const db = getDb();

  const uWhere = [`${day} BETWEEN ? AND ?`];
  const uArgs: (string | number)[] = [from, to];
  const jWhere = [`${day} BETWEEN ? AND ?`, "status = 'done'"];
  const jArgs: (string | number)[] = [from, to];
  if (bid) {
    uWhere.push("business_id = ?");
    uArgs.push(bid);
    jWhere.push("business_id = ?");
    jArgs.push(bid);
  }
  const U = uWhere.join(" AND ");
  const J = jWhere.join(" AND ");

  const usageByBiz = db
    .prepare(
      `SELECT business_id, COUNT(*) calls, COALESCE(SUM(tokens_in),0) tin, COALESCE(SUM(tokens_out),0) tout, COALESCE(SUM(cost),0) cost
       FROM usage_log WHERE ${U} GROUP BY business_id`
    )
    .all(...uArgs) as Row[];
  const contentByBiz = db
    .prepare(
      `SELECT business_id,
         SUM(CASE WHEN kind IN ('full','revise_image') THEN 1 ELSE 0 END) contents,
         SUM(CASE WHEN kind IN ('retext','resize','variant') THEN 1 ELSE 0 END) derived,
         SUM(CASE WHEN kind IN ('full','revise_image') AND EXISTS (SELECT 1 FROM usage_log u WHERE u.job_id = jobs.id AND u.legacy = 0) THEN 1 ELSE 0 END) tracked
       FROM jobs WHERE ${J} GROUP BY business_id`
    )
    .all(...jArgs) as Row[];
  const names = db.prepare("SELECT id, name FROM businesses").all() as { id: number; name: string }[];

  const ids = new Set<number | null>([...usageByBiz.map((r) => r.business_id as number | null), ...contentByBiz.map((r) => r.business_id as number)]);
  const businesses = [...ids].map((id) => {
    const u = usageByBiz.find((r) => r.business_id === id);
    const c = contentByBiz.find((r) => r.business_id === id);
    const contents = Number(c?.contents ?? 0);
    const tracked = Number(c?.tracked ?? 0);
    const tin = Number(u?.tin ?? 0);
    const tout = Number(u?.tout ?? 0);
    const cost = Number(u?.cost ?? 0);
    return {
      id,
      name: id === null ? "İşletmeye bağlı olmayan (v7 öncesi analizler)" : names.find((n) => n.id === id)?.name ?? `Silinmiş işletme #${id}`,
      contents,
      derived: Number(c?.derived ?? 0),
      calls: Number(u?.calls ?? 0),
      tokens_in: tin,
      tokens_out: tout,
      tokens: tin + tout,
      cost,
      cost_per_content: contents ? cost / contents : null,
      // tokens are only known for content produced since v7
      tracked,
      tokens_per_content: tracked ? (tin + tout) / tracked : null,
    };
  });
  businesses.sort((a, b) => b.cost - a.cost || b.contents - a.contents);

  const sum = (k: "contents" | "derived" | "calls" | "tokens_in" | "tokens_out" | "cost" | "tracked") => businesses.reduce((a, b) => a + b[k], 0);
  const contents = sum("contents");
  const tokens = sum("tokens_in") + sum("tokens_out");
  const cost = sum("cost");
  const legacy = (db.prepare(`SELECT COUNT(*) n FROM usage_log WHERE ${U} AND legacy = 1`).get(...uArgs) as { n: number }).n;
  const zeroCost = (db.prepare(`SELECT COUNT(*) n FROM usage_log WHERE ${U} AND legacy = 0 AND cost = 0`).get(...uArgs) as { n: number }).n;

  const byKind = db
    .prepare(`SELECT kind, COUNT(*) calls, COALESCE(SUM(tokens_in+tokens_out),0) tokens, COALESCE(SUM(cost),0) cost FROM usage_log WHERE ${U} GROUP BY kind ORDER BY cost DESC`)
    .all(...uArgs);
  const byModel = db
    .prepare(
      `SELECT CASE WHEN model = '' THEN '(bilinmiyor)' ELSE model END model, provider, COUNT(*) calls, COALESCE(SUM(tokens_in+tokens_out),0) tokens, COALESCE(SUM(cost),0) cost
       FROM usage_log WHERE ${U} GROUP BY 1, 2 ORDER BY cost DESC LIMIT 30`
    )
    .all(...uArgs);
  const daily = db
    .prepare(`SELECT ${day} day, COALESCE(SUM(cost),0) cost, COALESCE(SUM(tokens_in+tokens_out),0) tokens FROM usage_log WHERE ${U} GROUP BY 1 ORDER BY 1`)
    .all(...uArgs);

  return json({
    period: { from, to },
    totals: {
      contents,
      derived: sum("derived"),
      calls: sum("calls"),
      tokens_in: sum("tokens_in"),
      tokens_out: sum("tokens_out"),
      tokens,
      cost,
      cost_per_content: contents ? cost / contents : null,
      tracked: sum("tracked"),
      tokens_per_content: sum("tracked") ? tokens / sum("tracked") : null,
    },
    businesses,
    byKind,
    byModel,
    daily,
    notes: { legacy, zeroCost },
  });
});
