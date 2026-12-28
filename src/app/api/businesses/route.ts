import { getDb } from "@/lib/db";
import { HttpError, json, route } from "@/lib/http";
import { businessFields } from "@/lib/businessInput";
import { listBusinesses } from "@/lib/repo";
import { listSectors } from "@/lib/sectors";

export const GET = route(async () => {
  const counts = getDb()
    .prepare("SELECT business_id, COUNT(*) c FROM jobs WHERE status='done' GROUP BY business_id")
    .all() as { business_id: number; c: number }[];
  const logos = getDb().prepare("SELECT id, file FROM assets WHERE kind='logo'").all() as { id: number; file: string }[];
  const sectors = listSectors();
  return json(
    listBusinesses().map((b) => ({
      ...b,
      sector_name: sectors.find((x) => x.id === b.sector_id)?.name ?? "",
      job_count: counts.find((c) => c.business_id === b.id)?.c ?? 0,
      logo_file: logos.find((l) => l.id === b.logo_asset_id)?.file ?? null,
    }))
  );
});

export const POST = route(async (req) => {
  const f = businessFields(await req.json());
  if (!f.name) throw new HttpError(400, "İşletme adı gerekli.");
  delete f.logo_asset_id;
  const keys = Object.keys(f);
  const info = getDb()
    .prepare(`INSERT INTO businesses (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`)
    .run(...keys.map((k) => f[k]));
  return json({ id: Number(info.lastInsertRowid) });
});
