import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { fileInUse, getBusiness, getJob } from "@/lib/repo";
import { deleteDataFile } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (_req, { params }) => {
  const job = getJob(intParam((await params).id));
  if (!job) throw new HttpError(404, "İçerik bulunamadı.");
  // Size versions belong together: an original lists its resizes; a resize lists the original + its siblings.
  const sizes = getDb().prepare("SELECT id, aspect, output_file, kind FROM jobs WHERE parent_id = ? AND kind = 'resize' AND status = 'done' ORDER BY id");
  let children: { id: number; aspect: string; output_file: string; kind: string; original?: boolean }[];
  if (job.kind === "resize" && job.parent_id) {
    const parent = getDb().prepare("SELECT id, aspect, output_file, kind FROM jobs WHERE id = ? AND output_file IS NOT NULL").get(job.parent_id) as
      | { id: number; aspect: string; output_file: string; kind: string }
      | undefined;
    const siblings = (sizes.all(job.parent_id) as typeof children).filter((c) => c.id !== job.id);
    children = [...(parent ? [{ ...parent, original: true }] : []), ...siblings];
  } else children = sizes.all(job.id) as typeof children;
  // Headline variants (A/B) of the same image: the original + every variant.
  const vq = getDb().prepare(
    "SELECT id, output_file, plan, rating FROM jobs WHERE parent_id = ? AND kind = 'variant' AND status = 'done' AND output_file IS NOT NULL ORDER BY id"
  );
  const rootId = job.kind === "variant" && job.parent_id ? job.parent_id : job.id;
  type VRow = { id: number; output_file: string; plan: string | null; rating: number | null };
  const vrows = vq.all(rootId) as VRow[];
  let variants: { id: number; output_file: string; headline: string; rating: number | null; original?: boolean }[] = [];
  if (vrows.length) {
    const root = getDb().prepare("SELECT id, output_file, plan, rating FROM jobs WHERE id = ? AND output_file IS NOT NULL").get(rootId) as VRow | undefined;
    const head = (r: VRow) => (r.plan ? String(JSON.parse(r.plan).headline ?? "") : "");
    variants = [
      ...(root ? [{ id: root.id, output_file: root.output_file, headline: head(root), rating: root.rating, original: true }] : []),
      ...vrows.map((r) => ({ id: r.id, output_file: r.output_file, headline: head(r), rating: r.rating })),
    ];
  }
  const series = job.series_id
    ? getDb().prepare("SELECT id, series_index, status FROM jobs WHERE series_id = ? ORDER BY series_index").all(job.series_id)
    : [];
  const ref = job.ref_job_id ? getDb().prepare("SELECT id, plan FROM jobs WHERE id = ?").get(job.ref_job_id) as { id: number; plan: string | null } | undefined : undefined;
  const ref_headline = ref?.plan ? (JSON.parse(ref.plan).headline as string) : null;
  const mannequin_name = job.mannequin_id ? ((getDb().prepare("SELECT name FROM mannequins WHERE id = ?").get(job.mannequin_id) as { name: string } | undefined)?.name ?? null) : null;
  const format_name = job.format_id ? ((getDb().prepare("SELECT name FROM formats WHERE id = ?").get(job.format_id) as { name: string } | undefined)?.name ?? null) : null;
  return json({ ...job, business_name: getBusiness(job.business_id)?.name ?? "", children, variants, series, ref_headline, mannequin_name, format_name });
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  const job = getJob(id);
  if (!job) throw new HttpError(404, "İçerik bulunamadı.");
  if (job.status === "running" || job.status === "queued") throw new HttpError(400, "Üretim sürerken silinemez.");
  getDb().prepare("DELETE FROM jobs WHERE id = ?").run(id);
  for (const f of [job.output_file, job.raw_file]) if (f && !fileInUse(f)) deleteDataFile(f);
  return json({ ok: true });
});
