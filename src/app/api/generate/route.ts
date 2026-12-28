import { HttpError, json, route } from "@/lib/http";
import { ASPECTS, cleanExtras, cleanStyling, COMPOSITIONS, CONTENT_TYPES, DEFAULT_ASPECT, isOneOf, PLACEMENT_MODES, TEXT_MODES, cleanTextPlace, cleanTextRules } from "@/lib/content";
import { getAsset, getBusiness, getFormat, getJob, getMannequin } from "@/lib/repo";
import { createJob, createSeries } from "@/lib/jobs";
import { normalizeUse, type Styling } from "@/lib/content";

/** Without the pattern section, "Kalıptan dikilmiş" falls back to automatic use. */
function sectionStyling(st: Styling, assetIds: number[], usePatterns: boolean): Styling {
  if (usePatterns) return st;
  const wear = { ...(st.wear ?? {}) };
  for (const id of assetIds) {
    const a = getAsset(id);
    if (a && normalizeUse(wear[String(id)] ?? a.wear_mode) === "fabric_pattern") wear[String(id)] = "auto";
  }
  return { ...st, wear, patterns: {} };
}
import { getGenSettings, getModelSettings, getProfileRow } from "@/lib/settings";

export const POST = route(async (req) => {
  const b = await req.json();
  const businessId = Number(b.business_id);
  const business = getBusiness(businessId);
  if (!business) throw new HttpError(400, "İşletme seçin.");
  // A format (an example post of this business) is followed strictly; the form settings stay as sent.
  const format = b.format_id ? getFormat(Number(b.format_id)) : null;
  if (b.format_id && (!format || format.business_id !== businessId)) throw new HttpError(400, "Seçilen format bulunamadı.");
  // Full-design format: the image model rebuilds the whole ad, so texts/logo/contact go into the design.
  if (format?.full_design && format.design_mode === "system") {
    // B: the system draws the text panel (logo, texts, feature rows, button, contact) – always spelled right.
    b.text_mode = "template";
    b.text_position = format.panel_side;
    if (b.logo_mode !== "none" && business.logo_asset_id) b.logo_mode = "overlay";
    if (b.contact_mode !== "none") b.contact_mode = "overlay";
    b.series_count = 1;
  } else if (format?.full_design) {
    b.text_mode = "ai";
    if (b.logo_mode === "overlay" || (b.logo_mode !== "none" && business.logo_asset_id)) b.logo_mode = business.logo_asset_id ? "ai" : "none";
    if (b.contact_mode === "overlay") b.contact_mode = "ai";
    b.series_count = 1;
  }
  // Template panel: the logo and contact line are drawn inside the panel, never by the image model.
  if (b.text_mode === "template") {
    if (b.logo_mode === "ai") b.logo_mode = "overlay";
    if (b.contact_mode === "ai") b.contact_mode = "overlay";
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
  // Button text: "" = AI decides, "-" = no button, anything else = exactly this text.
  const ctaIn = typeof b.cta === "string" ? b.cta.trim() : "";
  const textRules = cleanTextRules(ctaIn === "-" ? { cta_none: true } : { cta_fixed: ctaIn });
  const planSource: "ai" | "copy" | "reference" = b.plan_source === "copy" || b.plan_source === "reference" ? b.plan_source : "ai";
  let refJobId: number | null = null;
  let copiedPlan = null;
  if (planSource !== "ai") {
    const ref = getJob(Number(b.ref_job_id));
    if (!ref?.plan || ref.kind !== "full") throw new HttpError(400, "Seçilen plan bulunamadı.");
    refJobId = ref.id;
    if (planSource === "copy") copiedPlan = { ...ref.plan, caption: ref.caption || ref.plan.caption, hashtags: ref.hashtags.length ? ref.hashtags : ref.plan.hashtags };
    if (copiedPlan && textRules.cta_fixed) copiedPlan.cta = textRules.cta_fixed;
    else if (copiedPlan && textRules.cta_none) copiedPlan.cta = "";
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
    text_position: cleanTextPlace(isOneOf(TEXT_MODES, b.text_mode) ? b.text_mode : "system", b.text_position),
    auto_approve: !!b.auto_approve,
    profile_id: ms.profileId,
    composition: isOneOf(COMPOSITIONS, b.composition) ? b.composition : "auto",
    extra_story: !!b.extra_story && aspect !== "9:16",
    note: String(b.note ?? "").slice(0, 4000),
    asset_ids: assetIds,
    plan: copiedPlan,
    extras: cleanExtras(b.extras),
    // v17: sections the business has turned off are ignored even if the request carries them
    mannequin_id: business.use_mannequin && b.mannequin_id && getMannequin(Number(b.mannequin_id)) ? Number(b.mannequin_id) : null,
    styling: sectionStyling(cleanStyling(b.styling), assetIds, !!business.use_patterns),
    type_ref: b.type_ref === "none" ? "none" : /^\d+$/.test(String(b.type_ref ?? "")) ? String(b.type_ref) : "auto",
    plan_source: planSource,
    ref_job_id: refJobId,
    format_id: format?.id ?? null,
    fidelity: format ? "strict" : "guided",
    strict_retry: !!format && getGenSettings().formatRetry,
    full_design: !!format?.full_design,
    text_rules: textRules,
  };
  if (seriesCount > 1) {
    const ids = createSeries({ ...input, kind: "full" }, seriesCount);
    return json({ id: ids[0], ids });
  }
  const id = createJob({ ...input, kind: "full" });
  return json({ id, ids: [id] });
});
