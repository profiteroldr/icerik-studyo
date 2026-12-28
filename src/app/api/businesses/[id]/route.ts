import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { businessFields } from "@/lib/businessInput";
import { fileInUse, getAsset, getBusiness, listAssets } from "@/lib/repo";
import { deleteDataFile } from "@/lib/storage";
import { getSector } from "@/lib/sectors";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  const b = getBusiness(id);
  if (!b) throw new HttpError(404, "İşletme bulunamadı.");
  const sc = getSector(b.sector_id);
  return json({ ...b, assets: listAssets(id), sector_name: sc?.name ?? "", categories: sc?.categories ?? [] });
});

export const PUT = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  if (!getBusiness(id)) throw new HttpError(404, "İşletme bulunamadı.");
  const f = businessFields(await req.json());
  if (f.logo_asset_id) {
    const a = getAsset(Number(f.logo_asset_id));
    if (!a || a.business_id !== id) throw new HttpError(400, "Logo bu işletmeye ait değil.");
  }
  const keys = Object.keys(f);
  if (keys.length)
    getDb()
      .prepare(`UPDATE businesses SET ${keys.map((k) => `${k} = ?`).join(", ")}, updated_at = datetime('now') WHERE id = ?`)
      .run(...keys.map((k) => f[k]), id);
  return json({ ok: true });
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  const db = getDb();
  const files = [
    ...(db.prepare("SELECT file FROM assets WHERE business_id = ?").all(id) as { file: string }[]).map((r) => r.file),
    ...(db.prepare("SELECT file FROM type_examples WHERE business_id = ?").all(id) as { file: string }[]).map((r) => r.file),
    ...(db.prepare("SELECT output_file f FROM jobs WHERE business_id = ? UNION SELECT raw_file FROM jobs WHERE business_id = ?").all(id, id) as {
      f: string | null;
    }[]).map((r) => r.f),
  ];
  db.prepare("DELETE FROM businesses WHERE id = ?").run(id);
  for (const f of new Set(files)) if (f && !fileInUse(f)) deleteDataFile(f);
  return json({ ok: true });
});
