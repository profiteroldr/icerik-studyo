import { HttpError, intParam, json, route } from "@/lib/http";
import { getJob } from "@/lib/repo";
import { replanJob } from "@/lib/jobs";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (req, { params }) => {
  const job = getJob(intParam((await params).id));
  if (!job || job.status !== "awaiting") throw new HttpError(400, "Onay bekleyen plan bulunamadı.");
  const b = await req.json().catch(() => ({}));
  replanJob(job.id, String(b?.note ?? "").slice(0, 2000));
  return json({ ok: true });
});
