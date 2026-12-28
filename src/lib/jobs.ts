import { getSector } from "./sectors";
import { getDb } from "./db";
import crypto from "crypto";
import { EXPRESSIONS, FRAMINGS, GAZES, MANNEQUIN_ROLES, normalizeUse, patternCategory, optEn, optLabel, OUTFITS, POSES, productTypeLabel, Styling, useInfo } from "./content";
import { type TextRules, cleanTextPlace, ASPECTS, aspectInfo, compositionInfo, contentTypeLabel, DISLIKE_REASONS, LOGO_POSITIONS, LogoPosition, TEXT_POSITIONS } from "./content";
import { getGenSettings, getModelSettings, getPrompts, getSetting, setSetting } from "./settings";
import { chatText, generateImage, getProvider } from "./providers";
import { deleteDataFile, readDataFile, saveOutput, toDataUrl } from "./storage";
import { composeFinal, contactItems, cornersEn, OverlayText, planCorners } from "./overlay";
import { Asset, Business, Extras, fileInUse, getAsset, getBusiness, getJob, fillProductType, getFormat, getMannequin, getPattern, Pattern, Job, mannequinImages, MannequinImage, Plan, updateJob } from "./repo";

export type NewJob = {
  business_id: number;
  kind: Job["kind"];
  parent_id?: number | null;
  content_type: string;
  aspect: string;
  logo_mode: string;
  contact_mode: string;
  logo_asset_id: number | null;
  text_mode: string;
  text_position: string;
  auto_approve: boolean;
  profile_id?: number | null;
  composition?: string;
  extra_story?: boolean;
  plan?: Plan | null;
  plan_source?: "ai" | "copy" | "reference";
  ref_job_id?: number | null;
  extras?: Extras;
  mannequin_id?: number | null;
  styling?: Styling;
  type_ref?: string;
  format_id?: number | null;
  fidelity?: string;
  text_rules?: TextRules;
  strict_retry?: boolean;
  full_design?: boolean;
  note: string;
  revise_note?: string;
  asset_ids: number[];
};

const running = new Set<number>();
const now = () => new Date().toISOString().replace("T", " ").slice(0, 19);

function insertJob(input: NewJob, series?: { id: string; index: number }): number {
  const ms = getModelSettings(input.profile_id);
  const info = getDb()
    .prepare(
      `INSERT INTO jobs (business_id, kind, parent_id, status, step, content_type, aspect, logo_mode, contact_mode, logo_asset_id,
        text_mode, text_position, auto_approve, note, revise_note, asset_ids, profile_id, profile_name,
        composition, extra_story, series_id, series_index, plan_source, ref_job_id, extras, mannequin_id, styling, type_ref,
        format_id, fidelity, text_rules, strict_retry, full_design)
       VALUES (?, ?, ?, 'queued', 'Sırada', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.business_id,
      input.kind,
      input.parent_id ?? null,
      input.content_type,
      input.aspect,
      input.logo_mode,
      input.contact_mode,
      input.logo_asset_id,
      input.text_mode,
      input.text_position,
      input.auto_approve ? 1 : 0,
      input.note,
      input.revise_note ?? "",
      JSON.stringify(input.asset_ids),
      ms.profileId,
      ms.profileName,
      input.composition ?? "auto",
      input.extra_story ? 1 : 0,
      series?.id ?? null,
      series?.index ?? null,
      input.plan_source ?? (input.plan ? "copy" : "ai"),
      input.ref_job_id ?? null,
      JSON.stringify(input.extras ?? {}),
      input.mannequin_id ?? null,
      JSON.stringify(input.styling ?? {}),
      input.type_ref ?? "auto",
      input.format_id ?? null,
      input.fidelity ?? "guided",
      JSON.stringify(input.text_rules ?? {}),
      input.strict_retry ? 1 : 0,
      input.full_design ? 1 : 0
    );
  const id = Number(info.lastInsertRowid);
  if (input.plan) updateJob(id, { plan: input.plan, caption: input.plan.caption, hashtags: input.plan.hashtags });
  return id;
}

export function createJob(input: NewJob): number {
  const id = insertJob(input);
  const job = getJob(id)!;
  if (job.kind === "full" && input.plan) {
    // A copied plan needs no text-model call: approve it directly or wait for review.
    if (input.auto_approve) schedule(id, runImageStage);
    else updateJob(id, { status: "awaiting", step: "Plan onay bekliyor" });
  }
  else if (job.kind === "full") schedule(id, (j, b) => runPlanStage(j, b, true));
  else if (job.kind === "revise_image") schedule(id, runReviseImage);
  else if (job.kind === "caption") schedule(id, runCaption);
  return id;
}

/** N jobs share one text call (cheaper per post, consistent campaign). */
export function createSeries(input: NewJob, count: number): number[] {
  const sid = crypto.randomBytes(8).toString("hex");
  const ids: number[] = [];
  for (let i = 0; i < count; i++) ids.push(insertJob(input, { id: sid, index: i + 1 }));
  for (const id of ids.slice(1)) updateJob(id, { step: "Seri planı bekleniyor" });
  schedule(ids[0], (j, b) => runSeriesPlan(j, b, ids));
  return ids;
}

/** Same approved plan, new image only (no text-model call). */
export function regenerateJob(parentId: number): number {
  const p = getJob(parentId);
  if (!p || !p.plan || p.kind === "caption") throw new Error("Yeniden üretilecek plan bulunamadı.");
  return createJob({
    business_id: p.business_id,
    kind: "full",
    content_type: p.content_type,
    aspect: p.aspect,
    logo_mode: p.logo_mode,
    contact_mode: p.contact_mode,
    logo_asset_id: p.logo_asset_id,
    text_mode: p.text_mode,
    text_position: p.text_position,
    auto_approve: true,
    profile_id: p.profile_id,
    composition: p.composition,
    extra_story: !!p.extra_story,
    extras: p.extras,
    mannequin_id: p.mannequin_id,
    styling: p.styling,
    type_ref: p.type_ref,
    format_id: p.format_id,
    fidelity: p.fidelity,
    text_rules: p.text_rules,
    strict_retry: !!p.strict_retry,
    full_design: !!p.full_design,
    plan: p.plan,
    note: p.note,
    asset_ids: p.asset_ids,
  });
}

/** User approved (and possibly edited) the plan: generate the image. */
export function approveJob(id: number, plan: Plan) {
  updateJob(id, { plan, caption: plan.caption, hashtags: plan.hashtags, status: "queued", step: "Sırada", error: null });
  schedule(id, runImageStage);
}

/** Write a new plan for a job that is waiting for approval. */
export function replanJob(id: number, extraNote: string) {
  updateJob(id, { status: "queued", step: "Sırada", revise_note: extraNote, error: null });
  schedule(id, (j, b) => runPlanStage(j, b, false));
}

function schedule(id: number, fn: (job: Job, b: Business) => Promise<"done" | "awaiting">) {
  setImmediate(async () => {
    if (running.has(id)) return;
    running.add(id);
    try {
      const job = getJob(id);
      if (!job) return;
      updateJob(id, { status: "running", step: "Hazırlanıyor" });
      const b = getBusiness(job.business_id);
      if (!b) throw new Error("İşletme bulunamadı.");
      const result = await fn(job, b);
      if (result === "awaiting") updateJob(id, { status: "awaiting", step: "Plan onay bekliyor" });
      else updateJob(id, { status: "done", step: "Tamamlandı", finished_at: now() });
    } catch (e) {
      const msg = (e as Error)?.name === "TimeoutError" ? "Yapay zekâ sağlayıcısı zamanında yanıt vermedi." : (e as Error).message;
      console.error("job", id, e);
      updateJob(id, { status: "failed", error: msg, finished_at: now() });
    } finally {
      running.delete(id);
    }
  });
}

// ---------- helpers ----------

const KIND_LABEL: Record<string, string> = { product: "Ürün görseli", model: "Model görseli", logo: "Logo" };
const POSITION_EN: Record<string, string> = {
  "sol-ust": "top-left corner",
  "sag-ust": "top-right corner",
  "sol-alt": "bottom-left corner",
  "sag-alt": "bottom-right corner",
  "orta-ust": "top-center area",
};
const ZONE_EN: Record<string, string> = { ust: "top third", orta: "middle third", alt: "bottom third" };
/** Template panel area (v16): what the image model must leave empty. */
const PANEL_EN: Record<string, string> = {
  sol: "left 48% of the image",
  sag: "right 48% of the image",
  ust: "top 42% of the image",
  alt: "bottom 42% of the image",
};
const PANEL_TR: Record<string, string> = { sol: "sol yarısına", sag: "sağ yarısına", ust: "üst kısmına", alt: "alt kısmına" };
function panelSubject(p: string) {
  return { sol: "right half", sag: "left half", ust: "bottom part", alt: "top part" }[p] ?? "right half";
}

/** Plan lines for the system-designed text panel ("template" mode). */
function templateBlock(job: Job): string {
  if (job.text_mode !== "template") return "";
  return `YAZI PANELİ (sistem tasarlayacak – görselde yazı OLMAYACAK):
Sistem görselin ${PANEL_TR[job.text_position] ?? "sol yarısına"} logo, başlık, alt başlık, ikonlu maddeler, buton ve iletişim satırından oluşan bir panel ekleyecek.
- headline: en fazla 5 kelime, güçlü.
- subtext: en fazla 12 kelime (gerekmiyorsa boş).
- items: JSON'a "items" adında 2-4 kısa madde (her biri en fazla 6 kelime) EKLE. Bilgileri işletme bilgilerinden, ürün tanımlarından ve kullanıcı notundan al; olmayan hizmet, fiyat veya garanti UYDURMA.
- cta: buton yazısı, en fazla 3 kelime.
- image_prompt: İngilizce; ürün/sahne görselin ${panelSubject(job.text_position)} tarafında dursun, panel alanı sade ve kesintisiz arka plan olsun; görselde hiçbir yazı, ikon, buton, logo olmasın.`;
}

function loadAssets(job: Job): Asset[] {
  return job.asset_ids.map((i) => getAsset(i)).filter((a): a is Asset => !!a && a.business_id === job.business_id);
}

function logoAsset(job: Job, b: Business): Asset | null {
  const id = job.logo_asset_id ?? b.logo_asset_id;
  if (!id) return null;
  const a = getAsset(id);
  return a && a.business_id === b.id ? a : null;
}

function positionLabel(p: string) {
  return LOGO_POSITIONS.find((x) => x.id === p)?.label.toLocaleLowerCase("tr") ?? "sağ üst";
}
function zoneLabel(p: string) {
  return TEXT_POSITIONS.find((x) => x.id === p)?.label.toLocaleLowerCase("tr") ?? "üst";
}

function businessBlock(b: Business) {
  return [
    `Ad: ${b.name}`,
    b.sector && `Sektör: ${b.sector}`,
    b.description && `Hakkında: ${b.description}`,
    b.audience && `Hedef kitle: ${b.audience}`,
    b.tone && `Ses tonu: ${b.tone}`,
    b.colors.length && `Marka renkleri: ${b.colors.join(", ")}`,
    b.avoid && `Kullanılmayacaklar: ${b.avoid}`,
    b.phone && `Telefon: ${b.phone}`,
    b.instagram && `Instagram: @${b.instagram.replace(/^@/, "")}`,
    b.website && `Web: ${b.website}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Static part first (system prompt + type + business) so providers can cache it. */
function staticSystem(b: Business, contentType: string, fidelity = "guided") {
  const prompts = getPrompts();
  const typePrompt = prompts.types[contentType as keyof typeof prompts.types] ?? "";
  const rules = dislikeRules(b);
  void fidelity;
  const guide = "";
  const sector = getSector(b.sector_id);
  const sectorGuide = sector?.guide_tr.trim()
    ? `\n\nSEKTÖR: ${sector.name}\n${sector.guide_tr.trim()}`
    : sector && sector.id !== "genel"
      ? `\n\nSEKTÖR: ${sector.name}`
      : "";
  return `${prompts.system}

İÇERİK TÜRÜ: ${contentTypeLabel(contentType)}
${typePrompt}${
    guide
      ? `\n\nBU İŞLETMENİN "${contentTypeLabel(contentType)}" İÇERİKLERİ İÇİN REHBER (işletmenin örnek paylaşımlarından çıkarıldı; genel tür talimatıyla çelişirse bu rehber geçerlidir):\n${guide}\n(Rehberdeki yazı, fiyat ve rozet gibi öğeleri image_prompt'ta görsel modeline çizdirme; metinler ve grafik öğeler yukarıdaki kurallara göre eklenir.)`
      : ""
  }

İŞLETME
${businessBlock(b)}${b.style_summary.trim() ? `\n\nMARKA STİLİ (tasarımlarda bu çizgiyi koru):\n${b.style_summary.trim()}` : ""}${
    rules.tr.length ? `\n\nBU İŞLETMEDE SIK YAPILAN HATALAR – KAÇIN:\n- ${rules.tr.join("\n- ")}` : ""
  }${sectorGuide}`;
}

/** Most frequent thumbs-down reasons of this business become short rules. */
export function dislikeRules(b: Business): { tr: string[]; en: string[] } {
  const rows = getDb()
    .prepare("SELECT feedback_reasons FROM jobs WHERE business_id = ? AND rating = -1 ORDER BY id DESC LIMIT 30")
    .all(b.id) as { feedback_reasons: string }[];
  const count = new Map<string, number>();
  for (const r of rows) {
    try {
      for (const id of JSON.parse(r.feedback_reasons) as string[]) count.set(id, (count.get(id) ?? 0) + 1);
    } catch {}
  }
  const top = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => DISLIKE_REASONS.find((d) => d.id === id)).filter(Boolean);
  return { tr: top.map((d) => d!.rule_tr).filter(Boolean), en: top.map((d) => d!.rule_en).filter(Boolean) };
}

export function parsePlan(text: string): Plan {
  let t = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const s = t.indexOf("{");
  const e = t.lastIndexOf("}");
  if (s >= 0 && e > s) t = t.slice(s, e + 1);
  let j: Record<string, unknown>;
  try {
    j = JSON.parse(t);
  } catch {
    throw new Error("Metin modeli geçerli JSON döndürmedi. Yanıtın başı: " + text.slice(0, 200));
  }
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const plan: Plan = {
    headline: str(j.headline),
    subtext: str(j.subtext),
    cta: str(j.cta),
    image_prompt: str(j.image_prompt),
    caption: stripHashtags(str(j.caption)),
    hashtags: normalizeHashtags(j.hashtags),
  };
  const items = cleanItems(j.items);
  if (items.length) plan.items = items;
  if (!plan.image_prompt && !plan.caption) throw new Error("Metin modeli boş plan döndürdü.");
  return plan;
}

/** Short feature lines of a full-design format (e.g. "Metre ile", "Türkiye'nin her yerine gönderim"). */
export function cleanItems(v: unknown): string[] {
  const raw = Array.isArray(v) ? v : typeof v === "string" ? v.split(/\n/) : [];
  return raw
    .map((x) => (typeof x === "string" ? x.replace(/^[\s•\-–*]+/, "").replace(/\s+/g, " ").trim().slice(0, 70) : ""))
    .filter(Boolean)
    .slice(0, 6);
}

export function normalizeHashtags(v: unknown): string[] {
  const raw: string[] = Array.isArray(v) ? v.map(String) : typeof v === "string" ? v.split(/[\s,]+/) : [];
  const out: string[] = [];
  for (const r of raw) {
    const tag = "#" + r.replace(/^#+/, "").replace(/[\s#.,;:!?'"“”’()]/g, "");
    if (tag.length > 1 && !out.some((x) => x.toLocaleLowerCase("tr") === tag.toLocaleLowerCase("tr"))) out.push(tag);
    if (out.length === 5) break;
  }
  return out;
}

function stripHashtags(caption: string) {
  return caption.replace(/(^|\s)#[^\s#]+/g, "$1").replace(/[ \t]+\n/g, "\n").trim();
}

function words(s: string) {
  return s.trim() ? s.trim().split(/\s+/).length : 0;
}

export function avoidTerms(avoid: string): string[] {
  return avoid
    .split(/[,;\n]/)
    .map((x) => x.replace(/["'“”‘’]/g, "").replace(/\b(kelimesi|ifadesi|sözcüğü)\b/gi, "").trim().toLocaleLowerCase("tr"))
    .filter((x) => x.length >= 3);
}

// ---------- v12: format text rules ----------

/** Fill system-known placeholders ({indirim}, {fiyat}) from the job's graphic extras. */
function resolveTemplate(t: string, job: Job): string {
  const ex = job.extras ?? {};
  return t
    .replace(/\{indirim\}/gi, (ex.discount ?? "").replace(/^%/, "").trim() || "{indirim}")
    .replace(/\{fiyat\}/gi, (ex.price ?? "").trim() || "{fiyat}");
}

/** Regex for a template: literal parts must appear as-is, remaining {placeholders} match anything. */
function templateRegex(t: string): RegExp {
  const parts = t.split(/\{[^}]+\}/).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"));
  return new RegExp("^\\s*" + parts.join(".+?") + "\\s*$", "i");
}

/** The chosen format (an example post of this business) – the plan must follow its style. */
function formatBlock(job: Job): string {
  const f = getFormat(job.format_id);
  if (!f) return "";
  const head = `FORMAT (işletmenin örnek paylaşımı – bu içerik aynı düzen ve tarzda olacak; görsel modeline örnek görsel ayrıca gidecek):
${f.summary || "Örnek paylaşımın düzenine ve tarzına birebir uy."}`;
  if (job.full_design && job.text_mode === "template")
    return `${head}
Bu bir TAM TASARIM formatı ve yazıları SİSTEM çizecek: görsel modeli yalnızca örnekteki fotoğraf alanını ve arka planı yeniden yapacak; yazı paneli sonradan eklenecek. Metinleri örnekteki ton ve uzunlukta yaz; maddeleri (items) örnekteki ikonlu madde sayısı kadar (en fazla 4) yaz.`;
  if (job.full_design)
    return `${head}
Bu bir TAM TASARIM formatı: görsel modeli örnekteki tasarımın TAMAMINI yeniden yapacak (yazı blokları, ikonlu kutular/maddeler, buton, logo yeri, fotoğraf alanı). Senin görevin yeni metinleri yazmak:
- headline: örnekteki ana başlık gibi kısa ve güçlü (aynı uzunlukta).
- subtext: örnekte alt başlık varsa onun karşılığı, yoksa boş.
- items: JSON'a "items" adında bir dizi EKLE. Örnekteki her ikonlu kutu/madde satırı için bir kısa satır yaz (aynı sayıda, her biri en fazla 7 kelime). Bilgileri işletme bilgilerinden, ürün tanımlarından ve kullanıcı notundan al; olmayan bir hizmeti, fiyatı veya garantiyi UYDURMA – emin değilsen o maddeyi genel ve doğru tut.
- cta: örnekteki butonun karşılığı (kısa).
- image_prompt: tasarımı İngilizce tarif et: yazı bloklarının yeri ve hiyerarşisi, ikon stili, buton şekli/rengi, logo yeri, fotoğraf alanında ne olacağı (ürün/manken), arka plan, ışık. Metinleri image_prompt'a yazma; sistem ayrıca ekleyecek.`;
  return `${head}
Başlık, alt metin, CTA ve açıklamayı bu formattaki tarz, uzunluk ve tonda yaz; image_prompt'ta örneğin düzenini (ürün yeri, kadraj, arka plan, ışık, renk) tarif et. Ürün, metinler ve kişiler yeni içeriğe ait olacak.
(Formatta geçen yazı, fiyat ve rozet gibi öğeleri image_prompt'ta görsel modeline çizdirme; metinler ve grafik öğeler sistem kurallarına göre eklenir.)`;
}

/** Turkish rule lines for the plan prompt. */
function textRulesBlock(job: Job): string {
  const r = job.text_rules ?? {};
  const lines: string[] = [];
  if (r.headline_template) {
    const t = resolveTemplate(r.headline_template, job);
    lines.push(`- Başlık KALIBI (birebir uy): "${t}". Süslü parantezli yerleri ({urun} = ürünün kısa adı) uygun içerikle doldur, kalıbın geri kalanını AYNEN koru.`);
  }
  if (r.headline_max_words) lines.push(`- Başlık en fazla ${r.headline_max_words} kelime.`);
  if (r.headline_upper) lines.push("- Başlık tamamen BÜYÜK HARF yazılacak.");
  if (r.subtext_max_words) lines.push(`- Destek metni (subtext) en fazla ${r.subtext_max_words} kelime.`);
  if (r.cta_options?.length) lines.push(`- CTA yalnızca şunlardan biri olabilir: ${r.cta_options.map((c) => `"${c}"`).join(", ")}.`);
  if (r.cta_fixed) lines.push(`- CTA (buton yazısı) kullanıcı tarafından belirlendi: "${r.cta_fixed}". cta alanına AYNEN bunu yaz.`);
  if (r.cta_none) lines.push("- Bu içerikte buton/CTA OLMAYACAK: cta alanını boş bırak; image_prompt'ta buton isteme.");
  if (r.caption_structure) lines.push(`- Açıklama (caption) yapısı: ${r.caption_structure}`);
  if (r.fixed_hashtags?.length)
    lines.push(`- Şu hashtag'ler sabit ve listede ilk sırada olacak: ${r.fixed_hashtags.join(" ")}; kalan ${Math.max(0, 5 - r.fixed_hashtags.length)} hashtag'i sen seç (toplam 5).`);
  return lines.length ? "FORMAT METİN KURALLARI (zorunlu):\n" + lines.join("\n") : "";
}

function ruleIssues(plan: Plan, job: Job): string[] {
  const r = job.text_rules ?? {};
  const out: string[] = [];
  if (job.text_mode === "none") return out;
  if (r.headline_template) {
    const t = resolveTemplate(r.headline_template, job);
    if (!templateRegex(t).test(plan.headline)) out.push(`Başlık kalıba uymuyor; kalıp: "${t}".`);
  }
  if (r.headline_max_words && words(plan.headline) > r.headline_max_words) out.push(`Başlık en fazla ${r.headline_max_words} kelime olmalı.`);
  if (r.subtext_max_words && words(plan.subtext) > r.subtext_max_words) out.push(`Destek metni en fazla ${r.subtext_max_words} kelime olmalı.`);
  if (r.cta_options?.length && !r.cta_options.some((c) => c.toLocaleLowerCase("tr") === plan.cta.trim().toLocaleLowerCase("tr")))
    out.push(`CTA şu seçeneklerden biri olmalı: ${r.cta_options.join(", ")}.`);
  return out;
}

/** Deterministic fixes the system can apply itself (no AI). */
export function applyTextRules(plan: Plan, job: Job): Plan {
  const r = job.text_rules ?? {};
  const p = { ...plan };
  if (r.headline_upper && p.headline) p.headline = p.headline.toLocaleUpperCase("tr");
  if (r.cta_options?.length && job.text_mode !== "none") {
    const hit = r.cta_options.find((c) => c.toLocaleLowerCase("tr") === p.cta.trim().toLocaleLowerCase("tr"));
    p.cta = hit ?? r.cta_options[0];
  }
  if (job.text_mode !== "none") {
    if (r.cta_fixed) p.cta = r.cta_fixed;
    else if (r.cta_none) p.cta = "";
  }
  if (r.fixed_hashtags?.length) {
    const fixed = r.fixed_hashtags.slice(0, 5);
    const low = new Set(fixed.map((h) => h.toLocaleLowerCase("tr")));
    const rest = p.hashtags.filter((h) => !low.has(h.toLocaleLowerCase("tr")));
    p.hashtags = [...fixed, ...rest].slice(0, 5);
  }
  return p;
}

/** Cheap rule checks; any issue triggers a single text-only retry. */
export function validatePlan(plan: Plan, b: Business, textMode: string, job?: Job): string[] {
  const issues: string[] = job ? ruleIssues(plan, job) : [];
  const r = job?.text_rules ?? {};
  if (plan.hashtags.length !== 5) issues.push(`Tam 5 hashtag olmalı (şu an ${plan.hashtags.length}).`);
  if (!plan.caption) issues.push("Açıklama (caption) boş.");
  if (!plan.image_prompt) issues.push("image_prompt boş.");
  if (textMode !== "none") {
    if (!plan.headline) issues.push("Başlık (headline) boş.");
    if (!r.headline_max_words && !r.headline_template && words(plan.headline) > 7) issues.push("Başlık en fazla 6 kelime olmalı.");
    if (!r.subtext_max_words && words(plan.subtext) > 16) issues.push("Destek metni en fazla 14 kelime olmalı.");
    if (!r.cta_fixed && words(plan.cta) > 5) issues.push("CTA en fazla 4 kelime olmalı.");
  }
  const fields = { başlık: plan.headline, "destek metni": plan.subtext, cta: plan.cta, açıklama: plan.caption };
  for (const term of avoidTerms(b.avoid)) {
    for (const [name, val] of Object.entries(fields)) {
      if (val.toLocaleLowerCase("tr").includes(term)) issues.push(`"${term}" ifadesi ${name} içinde geçiyor; kullanılmamalı.`);
    }
  }
  return issues;
}

function feedbackBlock(b: Business, contentType: string): string {
  type Row = { plan: string; caption: string };
  const liked = getDb()
    .prepare(
      "SELECT plan, caption FROM jobs WHERE business_id = ? AND rating = 1 AND plan IS NOT NULL ORDER BY (content_type = ?) DESC, id DESC LIMIT 2"
    )
    .all(b.id, contentType) as Row[];
  const disliked = getDb()
    .prepare("SELECT plan, caption FROM jobs WHERE business_id = ? AND rating = -1 AND plan IS NOT NULL ORDER BY id DESC LIMIT 2")
    .all(b.id) as Row[];
  const lines: string[] = [];
  if (liked.length) {
    lines.push("BEĞENİLEN ÖRNEKLER (tarzını örnek al, kopyalama):");
    for (const r of liked) {
      const p = JSON.parse(r.plan) as Plan;
      lines.push(`- Başlık: "${p.headline}" | Alt: "${p.subtext}" | CTA: "${p.cta}" | Açıklama başı: "${r.caption.slice(0, 160).replace(/\n+/g, " ")}"`);
    }
  }
  if (disliked.length) {
    lines.push("BEĞENİLMEYEN BAŞLIKLAR (bu tarzdan kaçın): " + disliked.map((r) => `"${(JSON.parse(r.plan) as Plan).headline}"`).join(", "));
  }
  return lines.join("\n");
}

function extrasLine(job: Job): string {
  const e = job.extras ?? {};
  const parts: string[] = [];
  if (e.price) parts.push(`fiyat etiketi "${e.price}"`);
  if (e.discount) parts.push(`indirim rozeti "${e.discount}"`);
  if (e.ribbon) parts.push(`köşe bandı "${e.ribbon}"`);
  if (!parts.length) return "";
  return `SİSTEM ÖĞELERİ: Görsele sistem tarafından ${parts.join(", ")} eklenecek. Başlıkta bunları tekrar etmen gerekmez; açıklamada kullanabilirsin. image_prompt'ta bunları çizdirme.`;
}

/** A past plan given as an example (structure/tone), rewritten for the new products and note. */
function referenceBlock(job: Job): string {
  if (job.plan_source !== "reference" || !job.ref_job_id) return "";
  const ref = getJob(job.ref_job_id);
  if (!ref?.plan) return "";
  const p = ref.plan;
  return `ÖRNEK PLAN (yapısını, tonunu ve kurgusunu temel al; bu içeriğin ürünlerine ve notuna göre yeniden yaz, birebir kopyalama):
${JSON.stringify({ headline: p.headline, subtext: p.subtext, cta: p.cta, image_prompt: p.image_prompt, caption: ref.caption || p.caption })}`;
}

// ---------- mannequin helpers ----------

function jobMannequin(job: Job): { name: string; description: string; images: MannequinImage[] } | null {
  const m = getMannequin(job.mannequin_id);
  if (!m) return null;
  return { name: m.name, description: m.description, images: mannequinImages(m.id).slice(0, 4) };
}

function wearOf(job: Job, a: Asset): string {
  return normalizeUse(job.styling?.wear?.[String(a.id)] ?? a.wear_mode);
}

/** The garment pattern a fabric is tailored into (only for the "fabric_pattern" use). */
function patternOf(job: Job, a: Asset): Pattern | null {
  if (wearOf(job, a) !== "fabric_pattern") return null;
  return getPattern(job.styling?.patterns?.[String(a.id)] ?? a.default_pattern_id);
}

/** Pattern images go right after the products; each remembers which product it belongs to. */
function patternRefs(job: Job, assets: Asset[]): Asset[] {
  const out: Asset[] = [];
  for (const a of assets) {
    if (a.kind !== "product") continue;
    const p = patternOf(job, a);
    if (p) out.push({ ...(a as Asset), id: -p.id, kind: "pattern", file: p.file, description: p.description, original_name: p.name, for_asset: a.id } as Asset & { for_asset: number });
  }
  return out;
}

const TYPE_EN: Record<string, string> = { fabric: "fabric", apparel: "garment", shoes: "pair of shoes", bag: "bag", accessory: "accessory", other: "product" };

function useLabel(a: Asset, use: string, job?: Job) {
  const u = useInfo(use);
  if (u.id === "fabric_pattern") {
    const p = job ? patternOf(job, a) : null;
    return p ? `${patternCategory(p.category).label} kalıbıyla dikilmiş: ${p.name}${p.description ? ` (${p.description})` : ""}` : "uygun bir kıyafet olarak dikilmiş";
  }
  return u.id === "auto" ? "yapay zekâ seçsin" : u.label;
}
function useEn(a: Asset, use: string, job?: Job, patternImage?: number) {
  const u = useInfo(use);
  if (u.id === "fabric_pattern") {
    const p = job ? patternOf(job, a) : null;
    if (p && patternImage)
      return `This FABRIC is tailored into the ${patternCategory(p.category).en} shown in Image ${patternImage}${p.description ? ` (${p.description})` : ""}, which the model wears. Take ONLY the cut, silhouette, length and construction details from Image ${patternImage}; the garment is made entirely of this fabric – reproduce the fabric's exact color, pattern, weave and texture and ignore the original color/material of Image ${patternImage}.`;
    return "This FABRIC is tailored into a modern, well-fitted garment that the model wears. Preserve the fabric's exact color, pattern, weave and texture.";
  }
  if (u.id !== "auto") return u.en;
  return `Present this ${TYPE_EN[a.product_type] ?? "product"} with the model in the most natural way for its type.`;
}

function patternSlot(job: Job, a: Asset) {
  const p = patternOf(job, a);
  return p ? patternCategory(p.category).slot : useInfo(wearOf(job, a)).slot;
}

/** How the rest of the outfit relates to the products (EN). */
function outfitEn(job: Job, products: Asset[]): string {
  const base = optEn(OUTFITS, job.styling?.outfit ?? "styled");
  const slots = products.map((a) => patternSlot(job, a)).filter(Boolean);
  if (slots.includes("full")) return `Rest of the look (shoes and accessories only – the product is the complete outfit): ${base}`;
  if (!slots.some((x) => ["top", "bottom", "outer", "garment"].includes(x!))) return `The model's whole outfit (the product is not the main garment): ${base}`;
  return `Rest of the outfit (everything except the product): ${base}`;
}

/** Turkish lines for the text model (no images – the description is enough there). */
function mannequinPlanLines(job: Job, assets: Asset[]): string {
  const products = assets.filter((a) => a.kind === "product");
  const m = jobMannequin(job);
  const b = getBusiness(job.business_id);
  if (b && !b.use_mannequin) {
    // v17: no mannequin section → the sector category describes the product
    const cats = products.map((a, i) => (a.category ? `Ürün ${i + 1}: ${a.category}` : "")).filter(Boolean);
    return cats.length ? `ÜRÜN KATEGORİLERİ: ${cats.join("; ")}.` : "";
  }
  const typed = products.map((a, i) => (a.product_type ? `Ürün ${i + 1}: ${productTypeLabel(a.product_type)}` : "")).filter(Boolean);
  if (!m) return typed.length ? `ÜRÜN TİPLERİ: ${typed.join("; ")}.` : "";
  const st = job.styling ?? {};
  const lines = [`MANKEN: ${m.name}${m.description ? ` – ${m.description}` : ""}. Görsel modeline kimlik referansları ayrıca verilecek; görselde bu kişi yer alacak.`];
  const opts = [
    st.pose && `Poz: ${optLabel(POSES, st.pose)}`,
    st.framing && `Kadraj: ${optLabel(FRAMINGS, st.framing)}`,
    st.expression && `İfade: ${optLabel(EXPRESSIONS, st.expression)}`,
    st.gaze && `Bakış: ${optLabel(GAZES, st.gaze)}`,
  ].filter(Boolean);
  if (opts.length) lines.push(opts.join(" · ") + " (sabit; image_prompt'ta bunlara uy).");
  if (products.length)
    lines.push(
      "Ürün ve kombin: " +
        products
          .map((a, i) => `Ürün ${i + 1}${a.product_type ? ` (${productTypeLabel(a.product_type)})` : ""} → ${useLabel(a, wearOf(job, a), job)}`)
          .join("; ") +
        `. Kombinin geri kalanı: ${optLabel(OUTFITS, st.outfit ?? "styled")}.`
    );
  else lines.push(`Kıyafet: ${optLabel(OUTFITS, st.outfit ?? "styled")}.`);
  return lines.join("\n");
}

/** English lines for the image model; mannequin images are attached first (Image 1..n). */
function mannequinPromptLines(job: Job, assets: Asset[], refs: Asset[], m: NonNullable<ReturnType<typeof jobMannequin>>, offset: number): string[] {
  const st = job.styling ?? {};
  const lines: string[] = [];
  const roleEn = (r: string) => MANNEQUIN_ROLES.find((x) => x.id === r)?.en ?? "reference";
  lines.push(
    `PERSON: Images 1-${m.images.length} are identity reference sheets of the same person ("${m.name}"): ${m.images.map((im, i) => `Image ${i + 1} = ${roleEn(im.role)}`).join(", ")}. Some of them contain several panels.`,
    "Generate ONE single photograph – NOT a collage, grid, contact sheet or multiple panels.",
    "This exact person must appear: preserve the face, facial features, hairstyle and hair color, eye color, skin tone and body proportions exactly as in the references."
  );
  const pose = [optEn(POSES, st.pose), optEn(FRAMINGS, st.framing), optEn(EXPRESSIONS, st.expression), optEn(GAZES, st.gaze)].filter(Boolean);
  if (pose.length) lines.push(`Pose and framing: ${pose.join("; ")}.`);
  refs.forEach((a, i) => {
    if (a.kind === "product") {
      const pi = refs.findIndex((r) => r.kind === "pattern" && (r as Asset & { for_asset?: number }).for_asset === a.id);
      lines.push(`Product in Image ${i + 1 + offset}: ${useEn(a, wearOf(job, a), job, pi >= 0 ? pi + 1 + offset : undefined)}`);
    }
  });
  const handsBusy = st.pose === "hands_pockets" || st.pose === "arms_crossed";
  if (handsBusy && refs.some((a) => a.kind === "product" && useInfo(wearOf(job, a)).hand))
    lines.push("Priority: showing the product overrides the pose – adapt the pose so that one hand clearly holds the product.");
  lines.push(outfitEn(job, refs.filter((a) => a.kind === "product")));
  lines.push("Natural, anatomically correct hands and fingers; realistic fabric drape and fit.");
  return lines;
}

async function mannequinDataUrls(m: NonNullable<ReturnType<typeof jobMannequin>>) {
  return Promise.all(m.images.map((im) => toDataUrl(im.file, 1536)));
}

function addCost(job: Job, extra: number) {
  const cur = getJob(job.id)?.cost ?? 0;
  updateJob(job.id, { cost: cur + extra });
}

// ---------- stage 1: plan (text only) ----------

async function runPlanStage(job: Job, b: Business, continueIfAuto: boolean): Promise<"done" | "awaiting"> {
  const ms = getModelSettings(job.profile_id);
  const gs = getGenSettings();
  if (!ms.textModel) throw new Error("Ayarlar'da metin modeli seçilmemiş.");
  const provider = getProvider(ms.textProviderId);
  const assets = loadAssets(job);
  const logo = logoAsset(job, b);
  const asp = aspectInfo(job.aspect);
  const contacts = contactItems(b);

  updateJob(job.id, { step: "İçerik planı hazırlanıyor" });

  // Assets with a saved description go as text (cheap); others as small images.
  const asImage = assets.filter((a) => gs.sendImages || !a.description.trim());
  const refLines = assets.map((a, i) => {
    const desc = a.description.trim() ? ` – ${a.description.trim()}` : "";
    const sent = asImage.includes(a) ? ` (ekteki görsel ${asImage.indexOf(a) + 1})` : "";
    return `${i + 1}. ${KIND_LABEL[a.kind] ?? a.kind}${desc}${sent}`;
  });
  if (logo && job.logo_mode === "ai") refLines.push(`${refLines.length + 1}. Logo (görsel modeline ayrıca verilecek)`);

  const textLine =
    job.text_mode === "template"
      ? `Metinler (headline, subtext, items, cta) SİSTEMİN çizeceği yazı panelinde yer alacak; image_prompt'ta görselde HİÇBİR yazı olmamasını iste.`
      : job.text_mode === "system"
      ? `Görsel üstü metinler (headline, subtext, cta) görsel üretildikten sonra SİSTEM tarafından görselin ${zoneLabel(job.text_position)} bölümüne eklenecek. image_prompt içinde görselde HİÇBİR yazı olmamasını ve ${zoneLabel(job.text_position)} bölümün sade/boş bırakılmasını iste.`
      : job.text_mode === "none"
        ? "Görselde hiçbir metin olmayacak. headline, subtext, cta boş bırakılabilir; image_prompt'ta yazı olmamasını belirt."
        : "Görsel üstü metinleri görsel modeli yazacak; image_prompt'ta metinlerin yerleşimini ve tipografisini tarif et.";
  const logoLine =
    job.logo_mode === "overlay" && logo
      ? `Logo sonradan sistem tarafından ${positionLabel(b.logo_position)} köşeye eklenecek; o alanı sade bırak, logo çizdirme.`
      : job.logo_mode === "ai" && logo
        ? "Logo görsel modeline referans olarak verilecek; tasarıma aslına sadık yerleştirilmeli."
        : "Logo yok; hiçbir logo veya marka işareti çizdirme.";
  const contactLine =
    job.contact_mode === "overlay" && contacts.length
      ? "İletişim bilgileri en alta sistem tarafından ince şerit olarak eklenecek; alt %7'yi sade bırak."
      : job.contact_mode === "ai" && contacts.length
        ? `Şu iletişim bilgileri görselde küçük ve okunaklı yer almalı: ${contacts.join(" | ")}`
        : "İletişim bilgisi görselde yer almayacak.";

  const feedback = feedbackBlock(b, job.content_type);
  const comp = compositionInfo(job.composition);
  const compLine =
    comp.id === "auto"
      ? "KOMPOZİSYON: Konsepte en uygun kompozisyonu sen seç."
      : `KOMPOZİSYON (sabit): ${comp.label}. Bu kompozisyon görsel modeline hazır tarif olarak verilecek; image_prompt'ta onu yeniden tarif etme, yalnızca bu içeriğe özgü sahne detaylarını (arka plan rengi/dokusu, aksesuarlar, ışık tonu, metin alanı) en fazla 60 kelimeyle yaz.`;
  const user = [
    `GÖRSEL BOYUTU: ${asp.id} (${asp.w}x${asp.h})${job.extra_story ? " – aynı görselden 9:16 hikâye sürümü de çıkarılacak; ana öğe ortada ve kenarlarda pay bırakılmalı." : ""}`,
    compLine,
    extrasLine(job),
    `METİN: ${textLine}`,
    `LOGO: ${logoLine}`,
    `İLETİŞİM: ${contactLine}`,
    refLines.length ? "REFERANSLAR:\n" + refLines.join("\n") : "REFERANS YOK: Tasarımı tamamen sen kurgula.",
    mannequinPlanLines(job, assets),
    formatBlock(job),
    templateBlock(job),
    textRulesBlock(job),
    feedback,
    referenceBlock(job),
    `KULLANICI NOTU: ${job.note.trim() || "(yok)"}`,
    job.revise_note.trim() ? `PLAN İÇİN EK İSTEK: ${job.revise_note.trim()}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const images = await Promise.all(asImage.map((a) => toDataUrl(a.file, 768)));
  const system = staticSystem(b, job.content_type, job.fidelity);
  const call = (u: string) =>
    chatText({
      provider,
      model: ms.textModel,
      system,
      user: u,
      images,
      json: true,
      reasoning: gs.reasoning,
      maxTokens: 2500,
      tag: { business_id: b.id, job_id: job.id, kind: "plan" },
    });

  let { text, cost } = await call(user);
  let plan = parsePlan(text);
  const issues = validatePlan(plan, b, job.text_mode, job);
  if (issues.length) {
    updateJob(job.id, { step: "Plan kurallara göre düzeltiliyor" });
    const retry = await call(`${user}\n\nÖNCEKİ YANITIN:\n${JSON.stringify(plan)}\n\nDÜZELTİLMESİ GEREKENLER:\n- ${issues.join("\n- ")}\nTüm alanları düzeltilmiş haliyle yeniden ver.`);
    cost += retry.cost;
    try {
      plan = parsePlan(retry.text);
    } catch {
      /* keep the first plan */
    }
  }
  plan = applyTextRules(plan, job);
  updateJob(job.id, { plan, caption: plan.caption, hashtags: plan.hashtags, text_model: ms.textModel, revise_note: "" });
  addCost(job, cost);

  if (continueIfAuto && job.auto_approve) {
    return runImageStage(getJob(job.id)!, b);
  }
  return "awaiting";
}

// ---------- series: one text call, N plans ----------

async function runSeriesPlan(leader: Job, b: Business, ids: number[]): Promise<"done" | "awaiting"> {
  const ms = getModelSettings(leader.profile_id);
  const gs = getGenSettings();
  try {
    if (!ms.textModel) throw new Error("Seçili profilde metin modeli yok.");
    const provider = getProvider(ms.textProviderId);
    for (const id of ids) updateJob(id, { status: "running", step: "Seri planı hazırlanıyor" });
    const assets = loadAssets(leader);
    const asImage = assets.filter((a) => gs.sendImages || !a.description.trim());
    const refLines = assets.map((a, i) => `${i + 1}. ${KIND_LABEL[a.kind] ?? a.kind}${a.description.trim() ? ` – ${a.description.trim()}` : ""}`);
    const comp = compositionInfo(leader.composition);
    const n = ids.length;
    const user = [
      `GÖREV: Aynı kampanyanın parçası olan ${n} FARKLI gönderi planı hazırla. Ortak görsel dil ve ton korunsun ama her gönderinin başlığı, açısı ve sahnesi farklı olsun (örn. ürün tanıtımı, fayda, detay, kullanım, çağrı). Yanıt: {"plans": [${n} plan]}.`,
      `GÖRSEL BOYUTU: ${aspectInfo(leader.aspect).id}`,
      comp.id === "auto" ? "KOMPOZİSYON: Her plan için uygun olanı seç." : `KOMPOZİSYON (sabit): ${comp.label}. image_prompt'ta yalnızca sahneye özgü detayları en fazla 60 kelimeyle yaz.`,
      leader.text_mode === "template"
        ? "METİN: Görselde yazı olmayacak; metinler sistemin çizeceği yazı paneline girecek."
        : leader.text_mode === "system"
        ? `METİN: Görsel üstü metinler sistem tarafından ${zoneLabel(leader.text_position)} bölüme basılacak; image_prompt'ta görselde yazı olmamasını ve o bölümün sade kalmasını iste.`
        : leader.text_mode === "none"
          ? "METİN: Görselde metin olmayacak."
          : "METİN: Görsel üstü metinleri görsel modeli yazacak; yerleşimi tarif et.",
      refLines.length ? "REFERANSLAR:\n" + refLines.join("\n") : "",
      mannequinPlanLines(leader, assets),
      formatBlock(leader),
      templateBlock(leader),
      textRulesBlock(leader),
      feedbackBlock(b, leader.content_type),
      referenceBlock(leader),
      `KULLANICI NOTU (kampanya teması): ${leader.note.trim() || "(yok)"}`,
    ]
      .filter(Boolean)
      .join("\n\n");
    const images = await Promise.all(asImage.map((a) => toDataUrl(a.file, 768)));
    const { text, cost } = await chatText({
      provider,
      model: ms.textModel,
      system: staticSystem(b, leader.content_type),
      user,
      images,
      schema: "series",
      tag: { business_id: b.id, job_id: leader.id, kind: "series" },
      reasoning: gs.reasoning,
      maxTokens: 1500 + 900 * n,
    });
    let raw: unknown;
    try {
      const t = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "");
      raw = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
    } catch {
      throw new Error("Metin modeli seri için geçerli JSON döndürmedi.");
    }
    const list = ((raw as { plans?: unknown[] }).plans ?? []).map((p) => parsePlan(JSON.stringify(p)));
    if (!list.length) throw new Error("Metin modeli seri planı döndürmedi.");
    const share = cost / n;
    ids.forEach((id, i) => {
      const plan = applyTextRules(list[i % list.length], getJob(id) ?? leader);
      updateJob(id, { plan, caption: plan.caption, hashtags: plan.hashtags, text_model: ms.textModel, cost: share });
    });
    for (const id of ids.slice(1)) {
      if (leader.auto_approve) schedule(id, runImageStage);
      else updateJob(id, { status: "awaiting", step: "Plan onay bekliyor" });
    }
    if (leader.auto_approve) return runImageStage(getJob(leader.id)!, b);
    return "awaiting";
  } catch (e) {
    for (const id of ids.slice(1)) updateJob(id, { status: "failed", error: (e as Error).message, finished_at: now() });
    throw e;
  }
}

// ---------- stage 2: image ----------

function overlayTextFor(job: Job, plan: Plan, b: Business): OverlayText | null {
  if (job.text_mode === "template")
    return {
      headline: plan.headline,
      subtext: plan.subtext,
      cta: plan.cta,
      position: job.text_position,
      fontId: b.font,
      accent: b.colors[0],
      template: true,
      items: plan.items ?? [],
    };
  if (job.text_mode !== "system") return null;
  return {
    headline: plan.headline,
    subtext: plan.subtext,
    cta: plan.cta,
    position: job.text_position,
    fontId: b.font,
    accent: b.colors[0],
  };
}

function imagePrompt(
  plan: Plan,
  job: Job,
  b: Business,
  refs: Asset[],
  contacts: string[],
  logo: Asset | null,
  offset = 0,
  mann: NonNullable<ReturnType<typeof jobMannequin>> | null = null
) {
  const recipe = compositionInfo(job.composition).recipe;
  const lines: string[] = recipe ? [recipe, plan.image_prompt, ""] : [plan.image_prompt, ""];
  if (mann) lines.push(...mannequinPromptLines(job, refs, refs, mann, offset), "");
  if (job.text_mode === "ai") {
    const texts: string[] = [];
    if (plan.headline) texts.push(`- Headline: "${plan.headline}"`);
    if (plan.subtext) texts.push(`- Supporting text: "${plan.subtext}"`);
    (plan.items ?? []).forEach((it, i) => texts.push(`- Feature line ${i + 1} (with a matching simple icon, like the example): "${it}"`));
    if (plan.cta) texts.push(`- Call to action${job.full_design ? " (as a button, styled like the example's button)" : ""}: "${plan.cta}"`);
    if (job.contact_mode === "ai" && contacts.length) texts.push(`- Contact line (small, legible): "${contacts.join("  •  ")}"`);
    if (texts.length)
      lines.push(
        "Render ONLY the following text, in Turkish, spelled exactly as given (keep ç ğ ı İ ö ş ü). No other words, letters or fake text:",
        ...texts,
        ""
      );
  } else {
    lines.push("Do NOT render any text, letters, numbers, words or watermarks anywhere in the image.");
    if (job.text_mode === "template")
      lines.push(
        `Composition: place the product/subject in the ${panelSubject(job.text_position)} of the frame. Leave the ${PANEL_EN[job.text_position] ?? "left 48% of the image"} as clean, continuous, softly lit background (no objects, no text, no icons, no buttons, no logos) – a designed text panel will be placed there later.`
      );
    if (job.text_mode === "system")
      lines.push(`Keep the ${ZONE_EN[job.text_position] ?? "top third"} of the image calm and uncluttered (simple or softly blurred background, no products or objects there) – headline text will be placed there later.`);
    if (job.contact_mode === "ai" && contacts.length)
      lines.push(`Exception: add one small, legible contact line exactly as: "${contacts.join("  •  ")}"`);
    lines.push("");
  }
  if (refs.length) {
    lines.push("Reference images (in attached order):");
    refs.forEach((a, i) => {
      const n = i + 1 + offset;
      if (a.kind === "product" && !b.use_mannequin)
        lines.push(`- Image ${n}: the product${a.category ? ` (category: "${a.category}")` : ""}. Keep it exactly identical (shape, color, pattern, label, proportions).`);
      else if (a.kind === "product")
        lines.push(`- Image ${n}: the product${a.product_type ? ` (a ${TYPE_EN[a.product_type] ?? "product"})` : ""}${a.product_type === "fabric" ? ". Reproduce its color, pattern, weave and texture exactly" : ". Keep it exactly identical (shape, color, pattern, label, proportions)"}.`);
      else if (a.kind === "model") lines.push(`- Image ${n}: the model. Preserve the person's face and identity exactly.`);
      else if (a.kind === "logo") lines.push(`- Image ${n}: the brand logo. Place it as provided; do not redraw or alter it.`);
      else if (a.kind === "style")
        lines.push(`- Image ${n}: STYLE reference only. Match its mood, lighting, color grading and overall feel; do NOT copy its objects, people or text.`);
      else if (a.kind === "pattern")
        lines.push(`- Image ${n}: GARMENT PATTERN (cut/shape template only): use its silhouette, length and construction; do NOT use its color, print or material – the garment is made from the fabric product.`);
      else if (a.kind === "type_example")
        lines.push(
          job.full_design && job.text_mode === "template"
            ? `- Image ${n}: the FORMAT TEMPLATE of this brand. Recreate only its photo part and background (lighting, colors, product placement, mood). Do NOT draw any of its text, icons, buttons or logo – the text area must stay empty.`
            : job.full_design
            ? `- Image ${n}: the FORMAT TEMPLATE – a complete ad design of this brand. Recreate the WHOLE design as closely as possible: layout grid, positions and hierarchy of all text blocks, typography style (weights, size ratios, colors), icon chips and feature rows with icons, button shape and color, logo position, photo area, background and lighting. Replace every word with the exact texts listed above (never copy the template's words), use the product image(s) in the photo area${job.logo_mode === "ai" ? " and the provided brand logo in the logo position" : ""}.`
            : job.fidelity === "strict"
            ? `- Image ${n}: the FORMAT TEMPLATE of this brand. STRICT: replicate its layout, framing, camera angle, product placement and scale, background, lighting and color palette as closely as possible – only the product (and person) change. Do NOT copy its text, logo or products.`
            : `- Image ${n}: an EXAMPLE post of this brand for this content type. Follow its layout, composition, framing, lighting and graphic feel; do NOT copy its text, logo, products or people.`
        );
    });
    lines.push("");
  }
  const guideEn = getFormat(job.format_id)?.summary_en.trim();
  if (guideEn) lines.push(`Format rules (from the brand's example post): ${guideEn}`);
  const sectorEn = getSector(b.sector_id)?.guide_en.trim();
  if (sectorEn) lines.push(sectorEn);
  for (const r of dislikeRules(b).en) lines.push(r);
  const ex = job.extras ?? {};
  if (ex.price || ex.discount || ex.ribbon) {
    const logoCorner = job.logo_mode === "overlay" && logo ? b.logo_position : null;
    const corners = Object.values(
      job.text_mode === "template"
        ? planCorners({
            logoCorner: job.text_position === "sol" ? "sol-ust" : job.text_position === "sag" ? "sag-ust" : null,
            textPosition: job.text_position === "ust" || job.text_position === "alt" ? job.text_position : null,
            extras: ex,
          })
        : planCorners({ logoCorner, textPosition: job.text_mode === "system" ? job.text_position : null, extras: ex })
    );
    lines.push(`Keep the ${cornersEn(corners)} corner area(s) free of important details – graphic badges will be added there. Do not draw any price tags, badges or stickers yourself.`);
  }
  if (job.extra_story) lines.push("Keep the main subject centered with generous safe margins on all sides (the image will also be reused in a taller format).");
  if (job.logo_mode === "overlay" && logo && job.text_mode !== "template") lines.push(`Keep the ${POSITION_EN[b.logo_position] ?? "top-right corner"} clean; do not draw any logo.`);
  if (job.logo_mode === "none" || !logo) lines.push("Do not draw any logo, watermark or brand mark.");
  if (job.contact_mode === "overlay" && contacts.length && job.text_mode !== "template") lines.push("Keep the bottom 7% of the image simple, with no text.");
  if (b.colors.length) lines.push(`Brand colors: ${b.colors.join(", ")}.`);
  lines.push(`Aspect ratio ${job.aspect}. High-end, professional Instagram/Facebook design. Sharp, high quality.`);
  return lines.join("\n");
}

async function renderImage(job: Job, prompt: string, refs: Asset[], extraRefs: string[] = []) {
  const ms = getModelSettings(job.profile_id);
  const gs = getGenSettings();
  if (!ms.imageModel) throw new Error("Ayarlar'da görsel modeli seçilmemiş.");
  const provider = getProvider(ms.imageProviderId);
  const images = [...extraRefs, ...(await Promise.all(refs.map((a) => toDataUrl(a.file, 1536))))];
  const { image, cost } = await generateImage({
    provider,
    model: ms.imageModel,
    prompt,
    images,
    aspect: job.aspect,
    imageSize: gs.imageSize,
    tag: { business_id: job.business_id, job_id: job.id, kind: job.kind === "revise_image" ? "revise" : "image" },
  });
  return { image, cost, model: ms.imageModel };
}

async function finalize(job: Job, b: Business, raw: Buffer, plan: Plan, rawFileExisting?: string | null) {
  const logo = logoAsset(job, b);
  const final = await composeFinal({
    raw,
    aspect: job.aspect,
    logo: job.logo_mode === "overlay" && logo ? readDataFile(logo.file) : null,
    logoPosition: b.logo_position as LogoPosition,
    contact: job.contact_mode === "overlay" ? contactItems(b) : [],
    barColor: b.colors[0],
    fontId: b.font,
    text: overlayTextFor(job, plan, b),
    extras: job.extras,
    colors: b.colors,
  });
  const rawFile = rawFileExisting ?? (await saveOutput(raw, "-raw"));
  const outFile = await saveOutput(final);
  return { rawFile, outFile };
}

async function runImageStage(job: Job, b: Business): Promise<"done"> {
  const plan = job.plan;
  if (!plan) throw new Error("Plan bulunamadı.");
  const assets = loadAssets(job);
  const logo = logoAsset(job, b);
  const mannJob = jobMannequin(job);
  const refs = [...assets, ...(mannJob ? patternRefs(job, assets) : [])];
  if (logo && job.logo_mode === "ai") refs.push(logo);
  // A type example (more specific) replaces the general style image – one style reference at most.
  const style = typeExampleAsset(job) ?? styleAsset(b);
  if (style) refs.push(style);
  updateJob(job.id, { step: "Görsel üretiliyor" });
  const mann = jobMannequin(job);
  const mannRefs = mann ? await mannequinDataUrls(mann) : [];
  const img = await renderImage(job, imagePrompt(plan, job, b, refs, contactItems(b), logo, mannRefs.length, mann), refs, mannRefs);
  addCost(job, img.cost);
  updateJob(job.id, { step: "Son düzenlemeler yapılıyor", image_model: img.model });
  const files = await finalize(job, b, img.image, plan);
  const prev = getJob(job.id)!;
  updateJob(job.id, { raw_file: files.rawFile, output_file: files.outFile });
  // A strict-format retry replaces the first attempt: drop its files.
  for (const f of [prev.raw_file, prev.output_file]) if (f && f !== files.rawFile && f !== files.outFile && !fileInUse(f, job.id)) deleteDataFile(f);
  if ((await afterImage(getJob(job.id)!, b)) === "retry") {
    getDb().prepare("UPDATE jobs SET strict_retries = strict_retries + 1 WHERE id = ?").run(job.id);
    updateJob(job.id, { step: "Formata uymadı – bir kez yeniden üretiliyor" });
    return runImageStage(getJob(job.id)!, b);
  }
  return "done";
}

// ---------- follow-ups ----------

async function runReviseImage(job: Job, b: Business): Promise<"done"> {
  const parent = job.parent_id ? getJob(job.parent_id) : null;
  if (!parent?.raw_file || !parent.plan) throw new Error("Revize edilecek içerik bulunamadı.");
  updateJob(job.id, { plan: parent.plan, caption: parent.caption, hashtags: parent.hashtags, text_model: parent.text_model, step: "Görsel revize ediliyor" });
  // Cheaper: previous image + product images only (the model/logo are already in the previous image).
  const refs = loadAssets(job).filter((a) => a.kind === "product");
  const prompt = [
    "Image 1 is an existing social media design. Edit it according to this revision request (written in Turkish):",
    `"${job.revise_note}"`,
    "Keep everything the request does not mention exactly the same: layout, product, model, colors" + (job.text_mode === "ai" ? ", and all Turkish text with exact spelling." : ". Do not add any text."),
    refs.length ? "The following images show the original product for accuracy." : "",
    `Aspect ratio ${job.aspect}.`,
  ]
    .filter(Boolean)
    .join("\n");
  const parentRaw = await toDataUrl(parent.raw_file, 1536);
  const mann = jobMannequin(job);
  const extra = [parentRaw];
  let finalPrompt = prompt;
  if (mann && mann.images.length) {
    extra.push(await toDataUrl(mann.images[0].file, 1024));
    finalPrompt += `\nImage 2 is an identity reference of the person ("${mann.name}"): keep this exact person (face, hair, body). Output ONE single photograph, not a collage.`;
  }
  const img = await renderImage(job, finalPrompt, refs, extra);
  updateJob(job.id, { step: "Son düzenlemeler yapılıyor", image_model: img.model, cost: img.cost });
  const files = await finalize(job, b, img.image, parent.plan);
  updateJob(job.id, { raw_file: files.rawFile, output_file: files.outFile });
  await afterImage(getJob(job.id)!, b);
  return "done";
}

/** Example post of this business for the job's content type, used as layout/style reference. */
function typeExampleAsset(job: Job): Asset | null {
  const f = getFormat(job.format_id);
  if (!f) return null;
  return { ...(f as unknown as Asset), kind: "type_example", description: f.summary, original_name: f.name } as Asset;
}

function styleAsset(b: Business): Asset | null {
  if (!getGenSettings().styleImage) return null;
  const r = getDb().prepare("SELECT * FROM assets WHERE business_id = ? AND kind = 'style' ORDER BY id DESC LIMIT 1").get(b.id) as Asset | undefined;
  return r ?? null;
}

/** Quality check + optional free story version after an image is ready. */
async function afterImage(job: Job, b: Business): Promise<"retry" | void> {
  // Strict formats always get a QC (layout check), even if QC is off in settings.
  if ((getGenSettings().qc || job.fidelity === "strict") && job.raw_file) {
    updateJob(job.id, { step: "Kalite kontrolü" });
    try {
      const r = await qualityCheck(job, b);
      if (r) {
        updateJob(job.id, { qc: { ok: r.ok, issues: r.issues } });
        addCost(job, r.cost);
        const layoutOff = r.issues.some((i) => /^\s*DÜZEN\s*:/i.test(i));
        const textOff = !!job.full_design && r.issues.some((i) => /^\s*YAZI\s*:/i.test(i));
        if ((layoutOff || textOff) && job.fidelity === "strict" && job.strict_retry && job.strict_retries < 1) return "retry";
      }
    } catch (e) {
      console.error("qc", job.id, e);
    }
  }
  if (job.extra_story && job.aspect !== "9:16") {
    try {
      await deriveSize(job.id, "9:16", true);
    } catch (e) {
      console.error("story", job.id, e);
    }
  }
}

async function qualityCheck(job: Job, b: Business): Promise<{ ok: boolean; issues: string[]; cost: number } | null> {
  const ms = getModelSettings(job.profile_id);
  if (!ms.textModel || !ms.textProviderId || !job.raw_file || !job.plan) return null;
  const provider = getProvider(ms.textProviderId);
  const products = loadAssets(job).filter((a) => a.kind === "product");
  const mannQc = jobMannequin(job);
  // Prefer the fabric that is tailored into a pattern – that is the riskiest transfer to check.
  const product = (mannQc && products.find((a) => patternOf(job, a))) || products[0];
  const images = [await toDataUrl(job.raw_file, 768)];
  if (product) images.push(await toDataUrl(product.file, 512));
  const mann = jobMannequin(job);
  const faceRef = mann?.images.find((im) => im.role === "face") ?? mann?.images[0];
  if (faceRef) images.push(await toDataUrl(faceRef.file, 768));
  const strictEx = job.fidelity === "strict" ? typeExampleAsset(job) : null;
  if (strictEx) images.push(await toDataUrl(strictEx.file, 768));
  const checks: string[] = [];
  if (strictEx)
    checks.push(
      `Görsel 1'in düzeni, format örneği olan Görsel ${images.length} ile uyumlu mu (ürünün yeri ve boyutu, kadraj, arka plan, ışık, renk dünyası)? Belirgin bir düzen farkı varsa o maddeyi "DÜZEN:" ile başlat. Ürün ve yazıların farklı olması normaldir.`
    );
  const tailored = product && mann ? patternOf(job, product) : null;
  if (tailored)
    checks.push(`Mankenin giydiği ${patternCategory(tailored.category).label.toLocaleLowerCase("tr")}, Görsel 2'deki kumaşın renk ve desenini taşıyor mu? Kumaş deseni kıyafete aktarılmamışsa ya da kıyafet farklı renkteyse bildir.`);
  else if (product && product.product_type === "fabric") checks.push("Görseldeki kumaşın rengi ve deseni, Görsel 2'deki kumaşla aynı mı?");
  else if (product) checks.push("Ürün, Görsel 2'deki referansa göre belirgin şekilde değişmiş mi (şekil, renk, desen, etiket)?");
  if (faceRef) {
    const n = images.length;
    checks.push(`Görseldeki kişi, Görsel ${n}'deki referans kişiyle (${mann!.name}) aynı mı? Yüz, saç veya vücut belirgin şekilde farklıysa bildir.`);
    checks.push("Görsel birden fazla kareden oluşan bir kolaj mı? (Tek fotoğraf olmalı.)");
  }
  if (job.text_mode === "ai") {
    const t = [job.plan.headline, job.plan.subtext, ...(job.plan.items ?? []), job.plan.cta].filter(Boolean).map((x) => `"${x}"`).join(", ");
    checks.push(
      `Görseldeki yazılar şu metinlerle birebir aynı ve doğru yazılmış mı: ${t}? Fazladan/bozuk harf, eksik ya da uydurma kelime var mı?${job.full_design ? ' Yazım hatası varsa o maddeyi "YAZI:" ile başlat.' : ""}`
    );
  } else checks.push("Görselde herhangi bir yazı, harf veya sayı var mı? (Olmamalı.)");
  if (job.logo_mode !== "ai") checks.push("Görselde logo veya marka işareti çizilmiş mi? (Olmamalı.)");
  checks.push("Ana öğe kadrajdan taşmış veya kesilmiş mi?");
  checks.push("Belirgin yapay zekâ bozulması (eriyen nesneler, bozuk eller/yüz) var mı?");
  const { text, cost } = await chatText({
    provider,
    model: ms.textModel,
    system:
      "Sosyal medya görsellerini denetleyen bir kalite kontrol uzmanısın. Yalnızca gerçek ve belirgin sorunları bildir; estetik tercihleri sorun sayma. Yanıt: {\"ok\": boolean, \"issues\": [kısa Türkçe maddeler]}. Sorun yoksa ok=true ve issues boş.",
    user: `Görsel 1: üretilen görsel.${product ? " Görsel 2: ürünün referans fotoğrafı." : ""}${faceRef ? ` Görsel ${product ? 3 : 2}: mankenin kimlik referansı.` : ""}${strictEx ? ` Görsel ${images.length}: format örneği.` : ""}\nKontrol et:\n- ${checks.join("\n- ")}`,
    images,
    schema: "qc",
    tag: { business_id: b.id, job_id: job.id, kind: "qc" },
    reasoning: "low",
    maxTokens: 800,
  });
  const t = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "");
  const j = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)) as { ok?: boolean; issues?: unknown[] };
  const issues = (j.issues ?? []).map(String).filter(Boolean).slice(0, 6);
  return { ok: issues.length === 0 && j.ok !== false, issues, cost };
}

/** Another aspect ratio from the same AI image – no AI call, no cost. */
export async function deriveSize(parentId: number, aspect: string, internal = false): Promise<number> {
  const parent = getJob(parentId);
  if (!parent || (!internal && parent.status !== "done") || !parent.raw_file || !parent.plan) throw new Error("Tamamlanmış içerik bulunamadı.");
  if (!ASPECTS.some((a) => a.id === aspect)) throw new Error("Geçersiz boyut.");
  if (aspect === parent.aspect) throw new Error("İçerik zaten bu boyutta.");
  const b = getBusiness(parent.business_id);
  if (!b) throw new Error("İşletme bulunamadı.");
  const info = getDb()
    .prepare(
      `INSERT INTO jobs (business_id, kind, parent_id, status, step, content_type, aspect, logo_mode, contact_mode, logo_asset_id,
        text_mode, text_position, auto_approve, note, asset_ids, plan, caption, hashtags, text_model, image_model, raw_file, profile_id, profile_name, composition, extras)
       VALUES (?, 'resize', ?, 'running', 'Boyut hazırlanıyor', ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      parent.business_id,
      parent.id,
      parent.content_type,
      aspect,
      parent.logo_mode,
      parent.contact_mode,
      parent.logo_asset_id,
      parent.text_mode,
      parent.text_position,
      parent.note,
      JSON.stringify(parent.asset_ids),
      JSON.stringify(parent.plan),
      parent.caption,
      JSON.stringify(parent.hashtags),
      parent.text_model,
      parent.image_model,
      parent.raw_file,
      parent.profile_id,
      parent.profile_name,
      parent.composition,
      JSON.stringify(parent.extras ?? {})
    );
  const id = Number(info.lastInsertRowid);
  try {
    const job = getJob(id)!;
    const files = await finalize(job, b, readDataFile(parent.raw_file), parent.plan, parent.raw_file);
    updateJob(id, { output_file: files.outFile, status: "done", step: "Tamamlandı", finished_at: now(), qc: parent.qc });
  } catch (e) {
    updateJob(id, { status: "failed", error: (e as Error).message, finished_at: now() });
  }
  return id;
}

async function runCaption(job: Job, b: Business): Promise<"done"> {
  const parent = job.parent_id ? getJob(job.parent_id) : null;
  if (!parent?.output_file || !parent.plan) throw new Error("Açıklaması yenilenecek içerik bulunamadı.");
  updateJob(job.id, { step: "Açıklama yeniden yazılıyor", output_file: parent.output_file, raw_file: parent.raw_file, image_model: parent.image_model });
  const ms = getModelSettings(job.profile_id);
  const gs = getGenSettings();
  if (!ms.textModel) throw new Error("Ayarlar'da metin modeli seçilmemiş.");
  const provider = getProvider(ms.textProviderId);
  const system = staticSystem(b, parent.content_type);
  // Text only: the plan already describes the image, no need to send it again.
  const user = [
    "GÖREV: Görsel hazır. Yalnızca yeni bir caption ve 5 hashtag yaz; öncekinden farklı olsun. headline, subtext, cta ve image_prompt alanlarını aynen döndür.",
    `MEVCUT PLAN: ${JSON.stringify({ ...parent.plan, caption: parent.caption, hashtags: parent.hashtags })}`,
    `KULLANICI NOTU: ${parent.note.trim() || "(yok)"}`,
    job.revise_note.trim() ? `AÇIKLAMA İÇİN EK İSTEK: ${job.revise_note.trim()}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  const call = (u: string) =>
    chatText({
      provider,
      model: ms.textModel,
      system,
      user: u,
      images: [],
      json: true,
      reasoning: gs.reasoning,
      maxTokens: 2000,
      tag: { business_id: b.id, job_id: job.id, kind: "caption" },
    });
  let { text, cost } = await call(user);
  let plan = parsePlan(text);
  const issues = validatePlan({ ...parent.plan, caption: plan.caption, hashtags: plan.hashtags }, b, "none");
  if (issues.length) {
    const r = await call(`${user}\n\nDÜZELTİLMESİ GEREKENLER:\n- ${issues.join("\n- ")}`);
    cost += r.cost;
    try {
      plan = parsePlan(r.text);
    } catch {}
  }
  updateJob(job.id, {
    plan: { ...parent.plan, caption: plan.caption, hashtags: plan.hashtags },
    caption: plan.caption,
    hashtags: plan.hashtags,
    cost,
    text_model: ms.textModel,
  });
  return "done";
}

/** Re-stamp edited text on the same AI image – no AI call, no cost. */
export async function retextJob(
  parentId: number,
  t: { headline: string; subtext: string; cta: string; items?: string[]; position?: string; extras?: Extras },
  kind: "retext" | "variant" = "retext"
): Promise<number> {
  const parent = getJob(parentId);
  if (!parent || parent.status !== "done" || !parent.raw_file || !parent.plan) throw new Error("Tamamlanmış içerik bulunamadı.");
  // Text fields only matter when the system stamps the text; badges/frame work in every mode.
  const b = getBusiness(parent.business_id);
  if (!b) throw new Error("İşletme bulunamadı.");
  const position = t.position ? cleanTextPlace(parent.text_mode, t.position) : parent.text_position;
  const plan: Plan =
    parent.text_mode === "system" || parent.text_mode === "template"
      ? {
          ...parent.plan,
          headline: t.headline.trim(),
          subtext: t.subtext.trim(),
          cta: t.cta.trim(),
          ...(parent.text_mode === "template" && t.items ? { items: cleanItems(t.items) } : {}),
        }
      : parent.plan;
  const info = getDb()
    .prepare(
      `INSERT INTO jobs (business_id, kind, parent_id, status, step, content_type, aspect, logo_mode, contact_mode, logo_asset_id,
        text_mode, text_position, auto_approve, note, asset_ids, plan, caption, hashtags, text_model, image_model, raw_file, profile_id, profile_name,
        composition, extras)
       VALUES (?, ?, ?, 'running', 'Metin basılıyor', ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      parent.business_id,
      kind,
      parent.id,
      parent.content_type,
      parent.aspect,
      parent.logo_mode,
      parent.contact_mode,
      parent.logo_asset_id,
      parent.text_mode,
      position,
      parent.note,
      JSON.stringify(parent.asset_ids),
      JSON.stringify(plan),
      parent.caption,
      JSON.stringify(parent.hashtags),
      parent.text_model,
      parent.image_model,
      parent.raw_file,
      parent.profile_id,
      parent.profile_name,
      parent.composition,
      JSON.stringify(t.extras ?? parent.extras ?? {})
    );
  const id = Number(info.lastInsertRowid);
  try {
    const job = getJob(id)!;
    const files = await finalize(job, b, readDataFile(parent.raw_file), plan, parent.raw_file);
    updateJob(id, { output_file: files.outFile, status: "done", step: "Tamamlandı", finished_at: now() });
  } catch (e) {
    updateJob(id, { status: "failed", error: (e as Error).message, finished_at: now() });
  }
  return id;
}

// ---------- asset analysis ----------

const ANALYZE_PROMPT = `Sosyal medya tasarımcısına ürün görsellerini tarif eden bir asistansın.
Görseldeki ürünü (model görseliyse kıyafeti, duruşu ve stili) Türkçe olarak en fazla 2 cümle ve 40 kelimeyle tanımla:
ürün türü, renk, malzeme/doku, desen ve öne çıkan detaylar. Kişinin yaşı, etnik kökeni gibi kişisel özelliklerini yazma.
Yalnızca tanımı yaz.`;

export function analyzeAssets(ids: number[]) {
  const ms = getModelSettings();
  if (!ms.textModel || !ms.textProviderId) return;
  for (const id of ids) getDb().prepare("UPDATE assets SET analysis_status='pending' WHERE id = ?").run(id);
  setImmediate(async () => {
    for (const id of ids) {
      try {
        const a = getAsset(id);
        if (!a) continue;
        const provider = getProvider(ms.textProviderId);
        const { text, cost } = await chatText({
          provider,
          model: ms.textModel,
          system: ANALYZE_PROMPT,
          user: `Bu ${a.kind === "model" ? "model" : "ürün"} görselini tanımla.`,
          images: [await toDataUrl(a.file, 768)],
          reasoning: "low",
          maxTokens: 600,
          tag: { business_id: a.business_id, kind: "analysis" },
        });
        const ai = text.replace(/\s+/g, " ").trim().slice(0, 400);
        // Imported products keep their name/price in front of the AI description.
        const desc = [a.base_description.trim(), ai].filter(Boolean).join(" – ").slice(0, 600);
        getDb().prepare("UPDATE assets SET description = ?, analysis_status = ? WHERE id = ?").run(desc, desc ? "done" : "failed", id);
        fillProductType(id);
        setSetting("cost.analysis", String(Number(getSetting("cost.analysis") ?? 0) + cost));
      } catch (e) {
        console.error("analyze", id, e);
        getDb().prepare("UPDATE assets SET analysis_status='failed' WHERE id = ?").run(id);
      }
    }
  });
}

// ---------- headline variants (v16) ----------

/**
 * A/B text variants on the same AI image: one cheap text-model call writes alternative
 * headline/subtext/cta (+ feature rows) sets, then each is stamped for free like "retext".
 */
export async function createVariants(parentId: number, count = 3): Promise<number[]> {
  const parent = getJob(parentId);
  if (!parent || parent.status !== "done" || !parent.raw_file || !parent.plan) throw new Error("Tamamlanmış içerik bulunamadı.");
  if (parent.text_mode !== "system" && parent.text_mode !== "template")
    throw new Error("Varyantlar yalnızca yazıyı sistemin bastığı içeriklerde yapılabilir.");
  const b = getBusiness(parent.business_id);
  if (!b) throw new Error("İşletme bulunamadı.");
  const ms = getModelSettings(parent.profile_id);
  if (!ms.textModel || !ms.textProviderId) throw new Error("Model profilinde metin modeli eksik.");
  const n = Math.max(2, Math.min(3, count));
  const tpl = parent.text_mode === "template";
  const p = parent.plan;
  const avoid = avoidTerms(b.avoid);
  const { text, cost } = await chatText({
    provider: getProvider(ms.textProviderId),
    model: ms.textModel,
    system:
      "Sosyal medya reklam metni varyantları yazan deneyimli bir metin yazarısın. Aynı görsel için A/B testi yapılacak. Yalnızca JSON döndür.",
    user: [
      `İŞLETME:\n${businessBlock(b)}`,
      `İÇERİK AMACI: ${contentTypeLabel(parent.content_type)}`,
      `MEVCUT METİNLER: başlık "${p.headline}", destek metni "${p.subtext}", CTA "${p.cta}"${tpl && p.items?.length ? `, maddeler: ${p.items.map((x) => `"${x}"`).join(", ")}` : ""}`,
      `GÖREV: Bu metinlere ${n} FARKLI alternatif yaz. Her biri farklı bir açıdan yaklaşsın (ör. fayda, merak, aciliyet, güven). Başlık en fazla ${tpl ? 5 : 6} kelime, destek metni en fazla 12 kelime, CTA en fazla 3 kelime.${tpl ? " Maddeleri (items) aynı sayıda yaz; bilgileri yalnızca mevcut maddelerden ve işletme bilgilerinden al, UYDURMA." : ""}`,
      avoid.length ? `KULLANMA: ${avoid.join(", ")}` : "",
      `Yanıt: {"variants": [{"headline": "", "subtext": "", "cta": ""${tpl ? ', "items": []' : ""}, "angle": "kısa açı adı"}]}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
    images: [],
    json: true,
    reasoning: "low",
    maxTokens: 1200,
    tag: { business_id: b.id, job_id: parent.id, kind: "variants" },
  });
  let list: { headline?: unknown; subtext?: unknown; cta?: unknown; items?: unknown }[] = [];
  try {
    const j = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    list = Array.isArray(j.variants) ? j.variants : [];
  } catch {
    throw new Error("Model geçerli varyant döndürmedi; tekrar deneyin.");
  }
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
  const clean = list
    .map((v) => ({
      headline: str(v.headline, 200),
      subtext: str(v.subtext, 300),
      cta: str(v.cta, 100) || p.cta,
      items: tpl ? (cleanItems(v.items).length ? cleanItems(v.items) : p.items ?? []) : undefined,
    }))
    .filter((v) => v.headline)
    .slice(0, n);
  if (!clean.length) throw new Error("Model varyant döndürmedi; tekrar deneyin.");
  const ids: number[] = [];
  for (const v of clean) ids.push(await retextJob(parent.id, v, "variant"));
  const share = cost / ids.length;
  for (const id of ids) updateJob(id, { cost: share });
  return ids;
}
