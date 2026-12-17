import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { fileInUse, getAsset } from "@/lib/repo";
import { deleteDataFile } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  const a = getAsset(id);
  if (!a) throw new HttpError(404, "Görsel bulunamadı.");
  getDb().prepare("UPDATE businesses SET logo_asset_id = NULL WHERE logo_asset_id = ?").run(id);
  getDb().prepare("DELETE FROM assets WHERE id = ?").run(id);
  if (!fileInUse(a.file)) deleteDataFile(a.file);
  return json({ ok: true });
});
