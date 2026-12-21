import { HttpError, intParam, json, route } from "@/lib/http";
import { getJob } from "@/lib/repo";
import { approveJob, cleanItems, normalizeHashtags } from "@/lib/jobs";
import { getModelSettings } from "@/lib/settings";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (req, { params }) => {
  const job = getJob(intParam((await params).id));
  if (!job || job.kind !== "full" || !(job.status === "awaiting" || job.status === "failed") || !job.plan) throw new HttpError(400, "Onay bekleyen plan bulunamadı.");
  const ms = getModelSettings(job.profile_id);
  if (!ms.imageModel || !ms.imageProviderId) throw new HttpError(400, `"${ms.profileName || "Varsayılan"}" profilinde görsel modeli eksik. Ayarlar'dan tamamlayın.`);
  const b = (await req.json().catch(() => ({}))) as { plan?: Record<string, unknown> };
  const p = b.plan ?? {};
  const str = (v: unknown, fallback: string, max = 4000) => (typeof v === "string" ? v.trim().slice(0, max) : fallback);
  const plan = {
    headline: str(p.headline, job.plan.headline, 200),
    subtext: str(p.subtext, job.plan.subtext, 300),
    cta: str(p.cta, job.plan.cta, 100),
    image_prompt: str(p.image_prompt, job.plan.image_prompt, 6000),
    caption: str(p.caption, job.plan.caption, 4000),
    hashtags: "hashtags" in p ? normalizeHashtags(p.hashtags) : job.plan.hashtags,
    ...((() => {
      const items = "items" in p ? cleanItems(p.items) : job.plan.items ?? [];
      return items.length ? { items } : {};
    })()),
  };
  if (!plan.image_prompt) throw new HttpError(400, "Tasarım talimatı boş olamaz.");
  approveJob(job.id, plan);
  return json({ ok: true });
});
