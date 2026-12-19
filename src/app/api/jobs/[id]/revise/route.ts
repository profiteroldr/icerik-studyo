import { HttpError, intParam, json, route } from "@/lib/http";
import { getJob } from "@/lib/repo";
import { createJob } from "@/lib/jobs";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (req, { params }) => {
  const parent = getJob(intParam((await params).id));
  if (!parent || parent.status !== "done" || !parent.raw_file) throw new HttpError(400, "Revize edilecek tamamlanmış içerik bulunamadı.");
  const { note } = await req.json();
  const n = String(note ?? "").trim();
  if (!n) throw new HttpError(400, "Revizyon notu yazın.");
  const id = createJob({
    business_id: parent.business_id,
    kind: "revise_image",
    parent_id: parent.id,
    content_type: parent.content_type,
    aspect: parent.aspect,
    logo_mode: parent.logo_mode,
    contact_mode: parent.contact_mode,
    logo_asset_id: parent.logo_asset_id,
    text_mode: parent.text_mode,
    text_position: parent.text_position,
    auto_approve: true,
    profile_id: parent.profile_id,
    extras: parent.extras,
    mannequin_id: parent.mannequin_id,
    styling: parent.styling,
    composition: parent.composition,
    note: parent.note,
    revise_note: n.slice(0, 2000),
    asset_ids: parent.asset_ids,
  });
  return json({ id });
});
