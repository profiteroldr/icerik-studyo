import { HttpError, intParam, json, route } from "@/lib/http";
import { getJob, updateJob } from "@/lib/repo";
import { DISLIKE_REASONS } from "@/lib/content";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (req, { params }) => {
  const job = getJob(intParam((await params).id));
  if (!job || job.status !== "done") throw new HttpError(400, "Tamamlanmış içerik bulunamadı.");
  const { rating, reasons } = await req.json();
  const r = rating === 1 || rating === -1 ? rating : null;
  const valid = new Set(DISLIKE_REASONS.map((d) => d.id as string));
  const rs = r === -1 && Array.isArray(reasons) ? reasons.map(String).filter((x) => valid.has(x)) : [];
  updateJob(job.id, { rating: r, feedback_reasons: rs });
  return json({ ok: true, rating: r, feedback_reasons: rs });
});
