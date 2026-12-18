import { HttpError, intParam, json, route } from "@/lib/http";
import { getAsset } from "@/lib/repo";
import { analyzeAssets } from "@/lib/jobs";
import { getModelSettings } from "@/lib/settings";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (_req, { params }) => {
  const a = getAsset(intParam((await params).id));
  if (!a || (a.kind !== "product" && a.kind !== "model")) throw new HttpError(400, "Analiz edilecek görsel bulunamadı.");
  if (!getModelSettings().textModel) throw new HttpError(400, "Önce Ayarlar'dan metin modelini seçin.");
  analyzeAssets([a.id]);
  return json({ ok: true });
});
