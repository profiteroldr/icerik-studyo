import { HttpError, intParam, json, route } from "@/lib/http";
import { getFormat } from "@/lib/repo";
import { analyzeFormat } from "@/lib/formatAnalysis";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  if (!getFormat(id)) throw new HttpError(404, "Format bulunamadı.");
  try {
    await analyzeFormat(id);
  } catch (e) {
    throw new HttpError(502, (e as Error).message || "Analiz başarısız.");
  }
  return json(getFormat(id));
});
