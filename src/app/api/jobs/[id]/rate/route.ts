import { HttpError, intParam, json, route } from "@/lib/http";
import { getJob, updateJob } from "@/lib/repo";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (req, { params }) => {
  const job = getJob(intParam((await params).id));
  if (!job || job.status !== "done") throw new HttpError(400, "Tamamlanmış içerik bulunamadı.");
  const { rating } = await req.json();
  const r = rating === 1 || rating === -1 ? rating : null;
  updateJob(job.id, { rating: r });
  return json({ ok: true, rating: r });
});
