import { HttpError, json, route } from "@/lib/http";
import { ASPECTS, cleanExtras, cleanStyling, COMPOSITIONS, CONTENT_TYPES, DEFAULT_ASPECT, isOneOf, PLACEMENT_MODES, TEXT_MODES, TEXT_POSITIONS } from "@/lib/content";
import { getAsset, getBusiness, getFormat, getJob, getMannequin, type Job } from "@/lib/repo";
import { applyTextRules, createJob, createSeries } from "@/lib/jobs";
import { getModelSettings, getProfileRow } from "@/lib/settings";

export const POST = route(async (req) => {
  const b = await req.json();
  const businessId = Number(b.business_id);
  const business = getBusiness(businessId);
  if (!business) throw new HttpError(400, "İşletme seçin.");
  // A saved format overrides the locked settings server-side (the form can't drift from it).
  const format = b.format_id ? getFormat(Number(b.format_id)) : null;
  if (b.format_id && (!format || format.business_id !== businessId)) throw new HttpError(400, "Seçilen format bulunamadı.");
  if (format) {
    const f = format.settings;
    Object.assign(b, {
      content_type: f.content_type,
      aspect: f.aspect,
      composition: f.composition,
      text_mode: f.text_mode,
      text_position: f.text_position,
      logo_mode: f.logo_mode,
      contact_mode: f.contact_mode,
      extra_story: f.extra_story,
      mannequin_id: f.mannequin_id,
      // per-product choices (wear/patterns) stay from the form, look settings come from the format
      styling: f.mannequin_id ? { ...(f.styling ?? {}), wear: b.styling?.wear, patterns: b.styling?.patterns } : {},
      extras: { price: b.extras?.price, discount: b.extras?.discount, ...f.extras },
      type_ref: format.fidelity === "strict" && f.example_id ? String(f.example_id) : format.fidelity === "free" ? "none" : b.type_ref,
    });
  }
  if (!isOneOf(CONTENT_TYPES, b.content_type)) throw new HttpError(400, "İçerik türü seçin.");
  const aspect = isOneOf(ASPECTS, b.aspect) ? b.aspect : DEFAULT_ASPECT;
  const logoMode = isOneOf(PLACEMENT_MODES, b.logo_mode) ? b.logo_mode : "none";
  const contactMode = isOneOf(PLACEMENT_MODES, b.contact_mode) ? b.contact_mode : "none";
  const assetIds: number[] = (Array.isArray(b.asset_ids) ? b.asset_ids : []).map(Number).slice(0, 8);
  for (const id of assetIds) {
    const a = getAsset(id);
    if (!a || a.business_id !== businessId) throw new HttpError(400, "Seçilen görsellerden biri bu işletmeye ait değil.");
  }
  let logoAssetId: number | null = b.logo_asset_id ? Number(b.logo_asset_id) : business.logo_asset_id;
  if (logoAssetId) {
    const a = getAsset(logoAssetId);
    if (!a || a.business_id !== businessId) logoAssetId = null;
  }
  if (logoMode !== "none" && !logoAssetId) throw new HttpError(400, "Logo eklenmesi seçildi ama işletmenin logosu yok.");
  const profileId = b.profile_id ? Number(b.profile_id) : null;
  if (profileId && !getProfileRow(profileId)) throw new HttpError(400, "Seçilen model profili bulunamadı.");
  const ms = getModelSettings(profileId);
  if (!ms.profileId) throw new HttpError(400, "Önce Ayarlar'dan bir model profili oluşturun.");
  if (!ms.textModel || !ms.textProviderId) throw new HttpError(400, `"${ms.profileName}" profilinde metin modeli eksik.`);
  if (b.auto_approve && (!ms.imageModel || !ms.imageProviderId)) throw new HttpError(400, `"${ms.profileName}" profilinde görsel modeli eksik.`);
  // Plan source: new AI plan, an archived plan as-is ("copy"), or an archived plan as an example ("reference").
  const planSource: "ai" | "copy" | "reference" = b.plan_source === "copy" || b.plan_source === "reference" ? b.plan_source : "ai";
  let refJobId: number | null = null;
  let copiedPlan = null;
  if (planSource !== "ai") {
    const ref = getJob(Number(b.ref_job_id));
    if (!ref?.plan || ref.kind !== "full") throw new HttpError(400, "Seçilen plan bulunamadı.");
    refJobId = ref.id;
    if (planSource === "copy") copiedPlan = { ...ref.plan, caption: ref.caption || ref.plan.caption, hashtags: ref.hashtags.length ? ref.hashtags : ref.plan.hashtags };
  }
  const seriesCount = planSource === "copy" ? 1 : Math.max(1, Math.min(6, Number(b.series_count) || 1));
  const input = {
    business_id: businessId,
    content_type: b.content_type,
    aspect,
    logo_mode: logoMode,
    contact_mode: contactMode,
    logo_asset_id: logoAssetId,
    text_mode: isOneOf(TEXT_MODES, b.text_mode) ? b.text_mode : "system",
    text_position: isOneOf(TEXT_POSITIONS, b.text_position) ? b.text_position : "ust",
    auto_approve: !!b.auto_approve,
    profile_id: ms.profileId,
    composition: isOneOf(COMPOSITIONS, b.composition) ? b.composition : "auto",
    extra_story: !!b.extra_story && aspect !== "9:16",
    note: String(b.note ?? "").slice(0, 4000),
    asset_ids: assetIds,
    plan: copiedPlan,
    extras: cleanExtras(b.extras),
    mannequin_id: b.mannequin_id && getMannequin(Number(b.mannequin_id)) ? Number(b.mannequin_id) : null,
    styling: cleanStyling(b.styling),
    type_ref: b.type_ref === "none" ? "none" : /^\d+$/.test(String(b.type_ref ?? "")) ? String(b.type_ref) : "auto",
    plan_source: planSource,
    ref_job_id: refJobId,
    format_id: format?.id ?? null,
    fidelity: format?.fidelity ?? "guided",
    text_rules: format?.text_rules ?? {},
    strict_retry: !!format?.strict_retry,
  };
  if (input.plan && format) input.plan = applyTextRules(input.plan, { ...input, text_rules: format.text_rules } as unknown as Job);
  if (seriesCount > 1) {
    const ids = createSeries({ ...input, kind: "full" }, seriesCount);
    return json({ id: ids[0], ids });
  }
  const id = createJob({ ...input, kind: "full" });
  return json({ id, ids: [id] });
});
