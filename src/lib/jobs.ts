import { getDb } from "./db";
import { aspectInfo, contentTypeLabel, LOGO_POSITIONS, LogoPosition } from "./content";
import { getModelSettings, getPrompts } from "./settings";
import { chatText, generateImage, getProvider } from "./providers";
import { readDataFile, saveOutput, toDataUrl } from "./storage";
import { composeFinal, contactItems } from "./overlay";
import { Asset, Business, getAsset, getBusiness, getJob, Job, Plan, updateJob } from "./repo";

export type NewJob = {
  business_id: number;
  kind: Job["kind"];
  parent_id?: number | null;
  content_type: string;
  aspect: string;
  logo_mode: string;
  contact_mode: string;
  logo_asset_id: number | null;
  note: string;
  revise_note?: string;
  asset_ids: number[];
};

const running = new Set<number>();

export function createAndStartJob(input: NewJob): number {
  const info = getDb()
    .prepare(
      `INSERT INTO jobs (business_id, kind, parent_id, status, step, content_type, aspect, logo_mode, contact_mode, logo_asset_id, note, revise_note, asset_ids)
       VALUES (?, ?, ?, 'queued', 'Sırada', ?, ?, ?, ?, ?, ?, ?, ?)`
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
      input.note,
      input.revise_note ?? "",
      JSON.stringify(input.asset_ids)
    );
  const id = Number(info.lastInsertRowid);
  setImmediate(() => {
    runJob(id).catch((e) => console.error("job", id, e));
  });
  return id;
}

async function runJob(id: number) {
  if (running.has(id)) return;
  running.add(id);
  try {
    const job = getJob(id);
    if (!job) return;
    updateJob(id, { status: "running", step: "Hazırlanıyor" });
    const business = getBusiness(job.business_id);
    if (!business) throw new Error("İşletme bulunamadı.");
    if (job.kind === "full") await runFull(job, business);
    else if (job.kind === "revise_image") await runReviseImage(job, business);
    else await runCaption(job, business);
    updateJob(id, { status: "done", step: "Tamamlandı", finished_at: new Date().toISOString().replace("T", " ").slice(0, 19) });
  } catch (e) {
    const msg = (e as Error)?.name === "TimeoutError" ? "Yapay zekâ sağlayıcısı zamanında yanıt vermedi." : (e as Error).message;
    updateJob(id, { status: "failed", error: msg, finished_at: new Date().toISOString().replace("T", " ").slice(0, 19) });
  } finally {
    running.delete(id);
  }
}

// ---------- helpers ----------

const KIND_LABEL: Record<string, string> = { product: "Ürün görseli", model: "Model görseli", logo: "Logo" };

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
const POSITION_EN: Record<string, string> = {
  "sol-ust": "top-left corner",
  "sag-ust": "top-right corner",
  "sol-alt": "bottom-left corner",
  "sag-alt": "bottom-right corner",
  "orta-ust": "top-center area",
};

function businessBlock(b: Business) {
  const lines = [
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
    b.email && `E-posta: ${b.email}`,
    b.address && `Adres: ${b.address}`,
  ].filter(Boolean);
  return lines.join("\n");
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
    caption: str(j.caption),
    hashtags: normalizeHashtags(j.hashtags),
  };
  if (!plan.image_prompt && !plan.caption) throw new Error("Metin modeli boş plan döndürdü.");
  return plan;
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

async function textPlan(job: Job, b: Business, assets: Asset[], logo: Asset | null) {
  const ms = getModelSettings();
  if (!ms.textModel) throw new Error("Ayarlar'da metin modeli seçilmemiş.");
  const provider = getProvider(ms.textProviderId);
  const prompts = getPrompts();
  const typePrompt = prompts.types[job.content_type as keyof typeof prompts.types] ?? "";
  const asp = aspectInfo(job.aspect);
  const contacts = contactItems(b);

  const refs = [...assets];
  if (logo && job.logo_mode === "ai") refs.push(logo);

  const logoLine =
    job.logo_mode === "overlay" && logo
      ? `Logo, görsel üretildikten sonra sistem tarafından ${positionLabel(b.logo_position)} köşeye eklenecek. O alanı sade bırak; image_prompt içinde logo çizdirme.`
      : job.logo_mode === "ai" && logo
        ? "Logo referans görsel olarak verildi; tasarıma aslına sadık şekilde yerleştirilmeli (image_prompt'ta belirt)."
        : "Logo kullanılmayacak; görselde hiçbir logo veya marka işareti olmamalı.";
  const contactLine =
    job.contact_mode === "overlay" && contacts.length
      ? "İletişim bilgileri görselin en altına sistem tarafından ince bir şerit olarak eklenecek. Görselin alt %7'lik kısmını sade bırak, oraya metin koyma."
      : job.contact_mode === "ai" && contacts.length
        ? `Şu iletişim bilgileri görselde küçük ve okunaklı yazılmalı: ${contacts.join(" | ")}`
        : "İletişim bilgisi görselde yer almayacak.";

  const user = [
    "İŞLETME",
    businessBlock(b),
    "",
    `İÇERİK TÜRÜ: ${contentTypeLabel(job.content_type)}`,
    `Tür yönergesi: ${typePrompt}`,
    `GÖRSEL BOYUTU: ${asp.id} (${asp.w}x${asp.h} piksel)`,
    `LOGO: ${logoLine}`,
    `İLETİŞİM: ${contactLine}`,
    `KULLANICI NOTU: ${job.note.trim() || "(yok)"}`,
    "",
    refs.length
      ? "REFERANS GÖRSELLER (ekteki sırayla):\n" + refs.map((a, i) => `${i + 1}. ${KIND_LABEL[a.kind] ?? a.kind}`).join("\n")
      : "REFERANS GÖRSEL YOK: Tasarımı tamamen sen kurgula.",
  ].join("\n");

  const images = await Promise.all(refs.map((a) => toDataUrl(a.file, 1024)));
  const { text, cost } = await chatText({ provider, model: ms.textModel, system: prompts.system, user, images });
  const plan = parsePlan(text);
  plan.caption = stripHashtags(plan.caption);
  return { plan, cost, refs, model: ms.textModel };
}

function imagePrompt(plan: Plan, job: Job, b: Business, refs: Asset[], contacts: string[], logo: Asset | null) {
  const lines: string[] = [plan.image_prompt, ""];
  const texts: string[] = [];
  if (plan.headline) texts.push(`- Headline: "${plan.headline}"`);
  if (plan.subtext) texts.push(`- Supporting text: "${plan.subtext}"`);
  if (plan.cta) texts.push(`- Call to action: "${plan.cta}"`);
  if (job.contact_mode === "ai" && contacts.length) texts.push(`- Contact line (small, legible): "${contacts.join("  •  ")}"`);
  if (texts.length) {
    lines.push(
      "Render ONLY the following text on the image, in Turkish, spelled exactly as given (keep every Turkish character: ç ğ ı İ ö ş ü). Do not add any other words, letters or fake text:",
      ...texts,
      ""
    );
  } else {
    lines.push("Do not render any text on the image.", "");
  }
  if (refs.length) {
    lines.push("Reference images (in attached order):");
    refs.forEach((a, i) => {
      if (a.kind === "product")
        lines.push(`- Image ${i + 1}: the product. Keep it exactly identical (shape, color, pattern, label, proportions).`);
      else if (a.kind === "model") lines.push(`- Image ${i + 1}: the model. Preserve the person's face and identity exactly.`);
      else if (a.kind === "logo")
        lines.push(`- Image ${i + 1}: the brand logo. Place it as provided; do not redraw, distort or change it.`);
    });
    lines.push("");
  }
  if (job.logo_mode === "overlay" && logo)
    lines.push(`Keep the ${POSITION_EN[b.logo_position] ?? "top-right corner"} clean and empty; do not draw any logo.`);
  if (job.logo_mode === "none" || !logo) lines.push("Do not draw any logo, watermark or brand mark.");
  if (job.contact_mode === "overlay" && contacts.length) lines.push("Keep the bottom 7% of the image simple, with no text.");
  if (b.colors.length) lines.push(`Brand colors to use: ${b.colors.join(", ")}.`);
  lines.push(`Aspect ratio ${job.aspect}. High-end, professional Instagram/Facebook design. Sharp, high quality.`);
  return lines.join("\n");
}

async function renderImage(job: Job, b: Business, prompt: string, refs: Asset[], extraRefs: string[] = []) {
  const ms = getModelSettings();
  if (!ms.imageModel) throw new Error("Ayarlar'da görsel modeli seçilmemiş.");
  const provider = getProvider(ms.imageProviderId);
  const images = [...extraRefs, ...(await Promise.all(refs.map((a) => toDataUrl(a.file, 1536))))];
  const { image, cost } = await generateImage({ provider, model: ms.imageModel, prompt, images, aspect: job.aspect });
  return { image, cost, model: ms.imageModel };
}

async function finalize(job: Job, b: Business, raw: Buffer, logo: Asset | null) {
  const contacts = contactItems(b);
  const final = await composeFinal({
    raw,
    aspect: job.aspect,
    logo: job.logo_mode === "overlay" && logo ? readDataFile(logo.file) : null,
    logoPosition: b.logo_position as LogoPosition,
    contact: job.contact_mode === "overlay" ? contacts : [],
    barColor: b.colors[0],
  });
  const rawFile = await saveOutput(raw, "-raw");
  const outFile = await saveOutput(final);
  return { rawFile, outFile };
}

// ---------- job kinds ----------

async function runFull(job: Job, b: Business) {
  const assets = loadAssets(job);
  const logo = logoAsset(job, b);
  updateJob(job.id, { step: "İçerik planı ve metinler hazırlanıyor" });
  const t = await textPlan(job, b, assets, logo);
  updateJob(job.id, {
    plan: t.plan,
    caption: t.plan.caption,
    hashtags: t.plan.hashtags,
    cost: t.cost,
    text_model: t.model,
    step: "Görsel üretiliyor",
  });
  const prompt = imagePrompt(t.plan, job, b, t.refs, contactItems(b), logo);
  const img = await renderImage(job, b, prompt, t.refs);
  updateJob(job.id, { step: "Son düzenlemeler yapılıyor", image_model: img.model, cost: t.cost + img.cost });
  const files = await finalize(job, b, img.image, logo);
  updateJob(job.id, { raw_file: files.rawFile, output_file: files.outFile });
}

async function runReviseImage(job: Job, b: Business) {
  const parent = job.parent_id ? getJob(job.parent_id) : null;
  if (!parent?.raw_file || !parent.plan) throw new Error("Revize edilecek içerik bulunamadı.");
  const logo = logoAsset(job, b);
  updateJob(job.id, { plan: parent.plan, caption: parent.caption, hashtags: parent.hashtags, text_model: parent.text_model, step: "Görsel revize ediliyor" });
  const assets = loadAssets(job);
  const refs = [...assets];
  if (logo && job.logo_mode === "ai") refs.push(logo);
  const prompt = [
    "Image 1 is an existing social media design. Edit it according to this revision request (written in Turkish):",
    `"${job.revise_note}"`,
    "Keep everything that the request does not mention exactly the same: layout, product, model, colors, and all Turkish text with exact spelling.",
    refs.length ? "The following images are the original references (product/model/logo) for accuracy." : "",
    `Aspect ratio ${job.aspect}.`,
  ]
    .filter(Boolean)
    .join("\n");
  const parentRaw = `data:image/png;base64,${readDataFile(parent.raw_file).toString("base64")}`;
  const img = await renderImage(job, b, prompt, refs, [parentRaw]);
  updateJob(job.id, { step: "Son düzenlemeler yapılıyor", image_model: img.model, cost: img.cost });
  const files = await finalize(job, b, img.image, logo);
  updateJob(job.id, { raw_file: files.rawFile, output_file: files.outFile });
}

async function runCaption(job: Job, b: Business) {
  const parent = job.parent_id ? getJob(job.parent_id) : null;
  if (!parent?.output_file || !parent.plan) throw new Error("Açıklaması yenilenecek içerik bulunamadı.");
  updateJob(job.id, { step: "Açıklama yeniden yazılıyor", output_file: parent.output_file, raw_file: parent.raw_file, image_model: parent.image_model });
  const ms = getModelSettings();
  if (!ms.textModel) throw new Error("Ayarlar'da metin modeli seçilmemiş.");
  const provider = getProvider(ms.textProviderId);
  const prompts = getPrompts();
  const system = `${prompts.system}

ÖZEL GÖREV: Görsel zaten hazır (ekte). Yalnızca yeni bir gönderi açıklaması ve 5 hashtag yaz. Önceki açıklamadan farklı olsun. headline, subtext, cta ve image_prompt alanlarını mevcut değerlerle aynen döndür.`;
  const user = [
    "İŞLETME",
    businessBlock(b),
    "",
    `İÇERİK TÜRÜ: ${contentTypeLabel(parent.content_type)}`,
    `Tür yönergesi: ${prompts.types[parent.content_type as keyof typeof prompts.types] ?? ""}`,
    `KULLANICI NOTU: ${parent.note.trim() || "(yok)"}`,
    job.revise_note.trim() ? `AÇIKLAMA İÇİN EK İSTEK: ${job.revise_note.trim()}` : "",
    "",
    `MEVCUT PLAN: ${JSON.stringify({ ...parent.plan, caption: parent.caption, hashtags: parent.hashtags })}`,
  ]
    .filter((x) => x !== "")
    .join("\n");
  const image = await toDataUrl(parent.output_file, 1024);
  const { text, cost } = await chatText({ provider, model: ms.textModel, system, user, images: [image] });
  const plan = parsePlan(text);
  const caption = stripHashtags(plan.caption);
  updateJob(job.id, {
    plan: { ...parent.plan, caption, hashtags: plan.hashtags },
    caption,
    hashtags: plan.hashtags,
    cost,
    text_model: ms.textModel,
  });
}

