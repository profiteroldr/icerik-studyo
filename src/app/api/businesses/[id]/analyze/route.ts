import { HttpError, intParam, json, route } from "@/lib/http";
import { listAssets } from "@/lib/repo";
import { analyzeAssets } from "@/lib/jobs";
import { getModelSettings } from "@/lib/settings";

type Ctx = { params: Promise<{ id: string }> };

/** Analyse every product/model image of the business that has no description yet. */
export const POST = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  if (!getModelSettings().textModel) throw new HttpError(400, "Önce Ayarlar'dan metin modelini seçin.");
  const ids = listAssets(id)
    .filter((a) => (a.kind === "product" || a.kind === "model") && !a.description.trim() && a.analysis_status !== "pending")
    .map((a) => a.id);
  analyzeAssets(ids);
  return json({ count: ids.length });
});
