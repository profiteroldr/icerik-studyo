import { HttpError, intParam, json, route } from "@/lib/http";
import { regenerateJob } from "@/lib/jobs";
import { getJob } from "@/lib/repo";
import { getModelSettings } from "@/lib/settings";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (_req, { params }) => {
  const job = getJob(intParam((await params).id));
  if (!job || !job.plan) throw new HttpError(400, "Planı olan içerik bulunamadı.");
  const ms = getModelSettings(job.profile_id);
  if (!ms.imageModel || !ms.imageProviderId) throw new HttpError(400, "Profilde görsel modeli eksik.");
  try {
    return json({ id: regenerateJob(job.id) });
  } catch (e) {
    throw new HttpError(400, (e as Error).message);
  }
});
