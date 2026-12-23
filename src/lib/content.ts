export const CONTENT_TYPES = [
  {
    id: "reklam",
    label: "Reklam",
    desc: "Amaç satış ve dönüşüm. Ürünün en güçlü faydası dikkat çekici bir başlıkla öne çıkar; görsel temiz, ürün odaklı ve profesyonel reklam görünümündedir. Net bir eylem çağrısı kullanılır (ör. “Hemen sipariş ver”).",
  },
  {
    id: "tanitim",
    label: "Tanıtım",
    desc: "Amaç ürünü/hizmeti tanıtmak ve marka algısı oluşturmak. Özellikler, kullanım alanı ve kalite anlatılır; satış baskısı düşüktür. Görsel estetik, katalog/yaşam tarzı hissindedir. Eylem çağrısı yumuşaktır (ör. “Koleksiyonu keşfet”).",
  },
  {
    id: "bilgi",
    label: "Bilgi",
    desc: "Amaç takipçiye faydalı bilgi vermek (ipucu, öneri, merak edilenler). Başlık bir bilgi veya soru içerir; açıklama madde madde ya da kısa paragraflarla yazılır. Görsel sade ve okunaklıdır; sonda işletmeye nazik bir yönlendirme yapılır.",
  },
  {
    id: "kampanya",
    label: "Kampanya / İndirim",
    desc: "Amaç kampanya, indirim veya duyuruyu duyurmak; öne çıkan ürün değil fırsattır. İndirim oranı, tarih ve koşulları mutlaka nota yaz – sistem uydurmaz, not boşsa genel kampanya dili kullanır. Görsel enerjik ve dikkat çekicidir, aciliyet hissi verir.",
  },
  {
    id: "ozel_gun",
    label: "Özel Gün",
    desc: "Bayram, Anneler Günü, yılbaşı, Cuma gibi günleri kutlamak için. Satış dili kullanılmaz; samimi, saygılı ve duygusal bir ton seçilir. Hangi gün olduğunu nota yaz (ör. “Ramazan Bayramı”); yazmazsan genel bir kutlama yapılır. Ürün varsa zarifçe yerleştirilir.",
  },
] as const;
export type ContentType = (typeof CONTENT_TYPES)[number]["id"];

/**
 * UI grouping of content types by purpose (v14). The stored/prompt types stay the same:
 * Satış → reklam | kampanya, Tanıtım → tanitim | bilgi, Özel Gün → ozel_gun.
 */
export const CONTENT_GROUPS = [
  {
    id: "satis",
    label: "Satış",
    desc: "Amaç ürünü sattırmak, mesaj ya da sipariş almak. Ürünün en güçlü faydası öne çıkar, net bir eylem çağrısı kullanılır.",
    subs: [
      { type: "reklam", label: "Normal", desc: "Ürün odaklı, temiz reklam görünümü (ör. “Hemen sipariş ver”)." },
      { type: "kampanya", label: "İndirim / Kampanya", desc: "Öne çıkan fırsattır; aciliyet hissi verir. İndirim oranını Grafik öğelere, tarih ve koşulları nota yaz – sistem uydurmaz." },
    ],
  },
  {
    id: "tanitim",
    label: "Tanıtım",
    desc: "Satış baskısı olmadan anlatmak: ürün, marka ya da takipçiye faydalı bir bilgi. Eylem çağrısı yumuşaktır.",
    subs: [
      { type: "tanitim", label: "Ürün / Marka", desc: "Özellikler, kullanım alanı ve kalite anlatılır; katalog / yaşam tarzı hissi (ör. “Koleksiyonu keşfet”)." },
      { type: "bilgi", label: "Bilgi / İpucu", desc: "İpucu, öneri ya da merak edilenler; başlık bir bilgi veya soru içerir, sonda nazik bir yönlendirme yapılır." },
    ],
  },
  {
    id: "ozel_gun",
    label: "Özel Gün",
    desc: "Bayram, Anneler Günü, yılbaşı, Cuma gibi günler; satış dili yok, samimi ve saygılı ton. Hangi gün olduğunu nota yaz.",
    subs: [{ type: "ozel_gun", label: "Özel Gün", desc: "" }],
  },
] as const;

export function contentGroupOf(type: string) {
  return CONTENT_GROUPS.find((g) => g.subs.some((s) => s.type === type)) ?? CONTENT_GROUPS[0];
}
/** "Satış · İndirim / Kampanya" style label for the UI (prompts keep contentTypeLabel). */
export function contentTypeDisplay(type: string) {
  const g = contentGroupOf(type);
  const sub = g.subs.find((s) => s.type === type);
  return g.subs.length > 1 && sub ? `${g.label} · ${sub.label}` : g.label;
}

export const ASPECTS = [
  { id: "4:5", label: "4:5 · Gönderi", w: 1080, h: 1350 },
  { id: "3:4", label: "3:4 · Gönderi", w: 1080, h: 1440 },
  { id: "1:1", label: "1:1 · Kare", w: 1080, h: 1080 },
  { id: "9:16", label: "9:16 · Hikâye / Reels", w: 1080, h: 1920 },
] as const;
export type Aspect = (typeof ASPECTS)[number]["id"];
/** Closest supported aspect for an image size (used for uploaded formats). */
export function nearestAspect(w: number, h: number): Aspect {
  if (!w || !h) return DEFAULT_ASPECT;
  const r = w / h;
  return ASPECTS.reduce((best, a) => (Math.abs(a.w / a.h - r) < Math.abs(best.w / best.h - r) ? a : best), ASPECTS[0] as (typeof ASPECTS)[number]).id;
}
export const DEFAULT_ASPECT: Aspect = "4:5";

export const PLACEMENT_MODES = [
  { id: "overlay", label: "Sistem üstüne yerleştirsin" },
  { id: "ai", label: "Yapay zekâ tasarıma işlesin" },
  { id: "none", label: "Eklenmesin" },
] as const;
export type PlacementMode = (typeof PLACEMENT_MODES)[number]["id"];

export const LOGO_POSITIONS = [
  { id: "sol-ust", label: "Sol üst" },
  { id: "sag-ust", label: "Sağ üst" },
  { id: "sol-alt", label: "Sol alt" },
  { id: "sag-alt", label: "Sağ alt" },
  { id: "orta-ust", label: "Orta üst" },
] as const;
export type LogoPosition = (typeof LOGO_POSITIONS)[number]["id"];

export const ASSET_KINDS = [
  { id: "product", label: "Ürün" },
  { id: "logo", label: "Logo" },
  { id: "style", label: "Stil örneği" },
] as const;
export type AssetKind = (typeof ASSET_KINDS)[number]["id"];

export const PROVIDER_TYPES = [
  { id: "openrouter", label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1" },
  { id: "google", label: "Google Gemini (AI Studio)", baseUrl: "https://generativelanguage.googleapis.com/v1beta" },
  { id: "openai_compatible", label: "OpenAI uyumlu (diğer)", baseUrl: "" },
] as const;
export type ProviderType = (typeof PROVIDER_TYPES)[number]["id"];

export function aspectInfo(id: string) {
  return ASPECTS.find((a) => a.id === id) ?? ASPECTS[0];
}
export function contentTypeLabel(id: string) {
  return CONTENT_TYPES.find((c) => c.id === id)?.label ?? id;
}
export function isOneOf<T extends { id: string }>(list: readonly T[], v: unknown): v is T["id"] {
  return typeof v === "string" && list.some((x) => x.id === v);
}

export const TEXT_MODES = [
  { id: "system", label: "Sistem bassın (hatasız)" },
  { id: "template", label: "Sistem tasarlasın – yazı paneli (başlık, maddeler, buton)" },
  { id: "ai", label: "Yapay zekâ yazsın" },
  { id: "none", label: "Görselde metin olmasın" },
] as const;
export type TextMode = (typeof TEXT_MODES)[number]["id"];

export const TEXT_POSITIONS = [
  { id: "ust", label: "Üst" },
  { id: "orta", label: "Orta" },
  { id: "alt", label: "Alt" },
] as const;
export type TextPosition = (typeof TEXT_POSITIONS)[number]["id"];

/** Where the system-designed text panel sits ("template" text mode, v16). */
export const PANEL_SIDES = [
  { id: "sol", label: "Solda", en: "left side" },
  { id: "sag", label: "Sağda", en: "right side" },
  { id: "ust", label: "Üstte", en: "top part" },
  { id: "alt", label: "Altta", en: "bottom part" },
] as const;
/** Valid text_position for a text mode. */
export function cleanTextPlace(mode: string, v: unknown): string {
  if (mode === "template") return PANEL_SIDES.some((p) => p.id === v) ? String(v) : "sol";
  return TEXT_POSITIONS.some((p) => p.id === v) ? String(v) : "ust";
}

export const IMAGE_SIZES = [
  { id: "1K", label: "1K (standart)" },
  { id: "2K", label: "2K (daha net, biraz daha pahalı)" },
] as const;

export const REASONING_LEVELS = [
  { id: "low", label: "Düşük (önerilen, ucuz)" },
  { id: "default", label: "Modelin varsayılanı" },
] as const;

export const DEFAULT_SYSTEM_PROMPT = `Sen Instagram ve Facebook için içerik hazırlayan kıdemli bir kreatif direktör ve metin yazarısın. Tek bir sosyal medya görseli için plan, görsel üstü metin ve gönderi açıklaması hazırlarsın.

KURALLAR
1. Kullanıcının notu en yüksek önceliktir.
2. Görsel üstü metinler Türkçe, kısa, akılda kalıcı ve yazım hatasız olur. Başlık en fazla 6 kelime.
3. Ürün aslına sadık kalır: şekil, renk, desen, etiket değişmez. Model varsa yüzü ve görünümü korunur.
4. Marka renkleri ve ses tonu kullanılır. "Kullanılmayacaklar" hiçbir yerde geçmez.
5. Fiyat, indirim, tarih gibi bilgileri yalnızca kullanıcı verdiyse kullan; uydurma.
6. caption hashtag içermez. hashtags tam 5 adet, sektöre ve içeriğe uygun, Türkçe ağırlıklı, # ile başlar.
7. image_prompt İNGİLİZCE yazılır: kompozisyon, arka plan, ışık, renk, stil, referans görsellerin kullanımı. Metin yerleşimi için verilen talimata uy.

ÇIKTI: Yalnızca şu alanlara sahip geçerli JSON:
{"headline": "", "subtext": "", "cta": "", "image_prompt": "", "caption": "", "hashtags": ["#a","#b","#c","#d","#e"]}
subtext (en fazla 14 kelime) ve cta (en fazla 4 kelime) gerekmiyorsa boş bırakılabilir. caption 2-5 kısa paragraf, ölçülü emoji.`;

export const DEFAULT_TYPE_PROMPTS: Record<ContentType, string> = {
  reklam:
    "Amaç satış ve dönüşüm. Ürünün en güçlü faydasını öne çıkar, dikkat çekici bir başlık ve net bir eylem çağrısı kullan. Tasarım temiz, ürün odaklı ve profesyonel reklam görünümünde olmalı. Açıklamada fayda, güven unsuru ve iletişim/satın alma yönlendirmesi olsun.",
  tanitim:
    "Amaç ürünü veya hizmeti tanıtmak ve marka algısı oluşturmak. Ürünün öne çıkan özelliklerini, kullanım alanını ve kalitesini anlat. Tasarım estetik, katalog/lifestyle hissi veren, satış baskısı düşük olmalı. Eylem çağrısı yumuşak olabilir.",
  bilgi:
    "Amaç takipçiye faydalı bilgi vermek (ipucu, öneri, merak edilenler). Başlık bir bilgi veya soru içersin. Tasarım okunaklı, sade ve bilgilendirici olmalı. Açıklamada bilgiyi madde madde veya kısa paragraflarla ver, sonunda işletmeye nazik bir yönlendirme yap.",
  kampanya:
    "Amaç kampanya, indirim veya duyuruyu duyurmak. Kampanya bilgisi (oran, tarih, koşul) kullanıcının notunda varsa başlıkta belirgin şekilde kullan; yoksa uydurma, genel bir kampanya dili kullan. Tasarım enerjik ve dikkat çekici olmalı, aciliyet hissi verilmeli.",
  ozel_gun:
    "Amaç özel bir günü kutlamak (bayram, anneler günü, yılbaşı, cuma vb. – hangi gün olduğu kullanıcının notunda belirtilir; belirtilmediyse genel bir kutlama yap). Satış dili kullanma; samimi, saygılı ve duygusal bir ton kullan. Ürün varsa zarif biçimde tasarıma yerleştir. Dini günlerde ölçülü ve saygılı ol.",
};

export const COMPOSITIONS = [
  { id: "auto", label: "Otomatik (yapay zekâ seçsin)", recipe: "" },
  {
    id: "studio",
    label: "Stüdyo ürün çekimi",
    recipe:
      "Professional studio product shot: the product as the hero, centered, on a seamless backdrop with a soft gradient, soft diffused key light from the upper left, gentle fill, subtle realistic contact shadow, crisp focus, premium e-commerce advertising look.",
  },
  {
    id: "flatlay",
    label: "Flat lay (yukarıdan)",
    recipe:
      "Top-down flat lay photographed from directly above: the product neatly arranged with 2-3 tasteful, related props, clean surface texture, soft natural window light, balanced grid-like arrangement, generous negative space.",
  },
  {
    id: "lifestyle",
    label: "Yaşam tarzı sahnesi",
    recipe:
      "Lifestyle scene: the product used or displayed in a realistic, aspirational everyday setting that fits the target audience, natural light, shallow depth of field, authentic editorial photography, the product clearly visible and in sharp focus.",
  },
  {
    id: "split",
    label: "İkiye bölünmüş düzen",
    recipe:
      "Split layout: one half shows the product large and sharp, the other half is a calm solid or softly textured color block in the brand palette, clean modern graphic design, strong visual balance.",
  },
  {
    id: "minimal",
    label: "Minimal tek renk",
    recipe:
      "Minimalist composition: a single solid background color from the brand palette, the product small-to-medium in size with a lot of empty space around it, soft shadow, calm, premium, quiet-luxury aesthetic.",
  },
  {
    id: "detail",
    label: "Detay / doku yakın çekim",
    recipe:
      "Macro detail close-up: extreme close-up of the product's material, texture and craftsmanship, raking side light to reveal texture, shallow depth of field, tactile and premium feeling.",
  },
] as const;

export function compositionInfo(id: string | null | undefined) {
  return COMPOSITIONS.find((c) => c.id === id) ?? COMPOSITIONS[0];
}

/** Reasons for a thumbs-down; each becomes a short rule for later generations. */
export const DISLIKE_REASONS = [
  { id: "yazi_bozuk", label: "Yazı bozuk", rule_tr: "Görsel üstü metinler kısa ve basit olsun.", rule_en: "Absolutely no garbled, extra or misspelled letters anywhere in the image." },
  { id: "urun_degismis", label: "Ürün değişmiş", rule_tr: "Ürünü tarif ederken referanstaki özellikleri aynen koru.", rule_en: "The product must be pixel-faithful to the reference: same shape, color, pattern, label and proportions. Do not redesign it." },
  { id: "renk_yanlis", label: "Renkler yanlış", rule_tr: "Marka renklerini belirgin şekilde kullan.", rule_en: "Use the exact brand colors given; avoid colors outside the brand palette." },
  { id: "siradan", label: "Sıradan tasarım", rule_tr: "Daha yaratıcı, dikkat çekici ve premium bir konsept öner.", rule_en: "Make the design striking and premium, editorial magazine quality; avoid a generic stock-photo look." },
  { id: "kalabalik", label: "Çok kalabalık", rule_tr: "Sade bir kompozisyon öner.", rule_en: "Keep the composition minimal with generous negative space and at most 1-2 props." },
  { id: "metin_zayif", label: "Metin zayıf", rule_tr: "Başlık ve açıklama daha özgün, net ve ikna edici olsun; klişelerden kaçın.", rule_en: "" },
] as const;

export const RIBBONS = ["", "YENİ", "SINIRLI STOK", "ÜCRETSİZ KARGO", "ÇOK SATAN", "SON GÜN"] as const;

/** Clean user input for system-stamped elements. */
export function cleanExtras(v: unknown): { price?: string; discount?: string; ribbon?: string; frame?: boolean } {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const t = (x: unknown, max: number) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, max) : "");
  const out: { price?: string; discount?: string; ribbon?: string; frame?: boolean } = {};
  const price = t(o.price, 28);
  let discount = t(o.discount, 12);
  if (/^\d{1,2}$/.test(discount)) discount = "%" + discount;
  const ribbon = t(o.ribbon, 22).toLocaleUpperCase("tr");
  if (price) out.price = price;
  if (discount) out.discount = discount;
  if (ribbon) out.ribbon = ribbon;
  if (o.frame === true) out.frame = true;
  return out;
}

export function hasExtras(e: { price?: string; discount?: string; ribbon?: string; frame?: boolean } | null | undefined) {
  return !!e && !!(e.price || e.discount || e.ribbon || e.frame);
}

// ---------- v8: mannequins ----------

export const MANNEQUIN_ROLES = [
  { id: "full", label: "Tam boy (önden)", en: "full-body front reference" },
  { id: "turnaround", label: "Çok açılı vücut", en: "multi-angle full-body turnaround sheet" },
  { id: "face", label: "Yüz açıları", en: "face angles sheet" },
  { id: "expressions", label: "İfadeler", en: "facial expressions sheet" },
  { id: "other", label: "Diğer", en: "additional reference" },
] as const;

type Opt = { id: string; label: string; en: string };
const AUTO = { id: "auto", label: "Otomatik", en: "" };

export const POSES: readonly Opt[] = [
  AUTO,
  { id: "standing", label: "Ayakta, düz duruş", en: "standing upright facing the camera, relaxed natural posture" },
  { id: "hands_pockets", label: "Eller cepte", en: "standing with both hands casually in the pockets" },
  { id: "arms_crossed", label: "Kollar kavuşturulmuş", en: "standing with arms crossed, confident stance" },
  { id: "hand_hip", label: "Bir el belde", en: "standing with one hand on the hip, fashion pose" },
  { id: "walking", label: "Yürürken", en: "walking naturally mid-stride toward the camera" },
  { id: "leaning", label: "Duvara yaslanmış", en: "leaning casually with one shoulder against a wall" },
  { id: "sitting_chair", label: "Sandalyede oturur", en: "sitting on a simple modern chair, upright and relaxed" },
  { id: "sitting_sofa", label: "Koltukta rahat", en: "sitting comfortably on a sofa, relaxed lounge pose" },
  { id: "sitting_floor", label: "Yerde oturur", en: "sitting on the floor with knees bent, casual pose" },
  { id: "over_shoulder", label: "Omuz üstünden bakış", en: "body turned away, looking back over the shoulder" },
  { id: "back", label: "Arkadan", en: "seen from behind, back to the camera" },
  { id: "profile", label: "Yandan (profil)", en: "standing in side profile" },
  { id: "touching", label: "Ürüne dokunurken", en: "gently touching or adjusting the product, showing its detail" },
];

export const FRAMINGS: readonly Opt[] = [
  AUTO,
  { id: "full", label: "Tam boy", en: "full-body shot, head to toe fully in frame" },
  { id: "knee", label: "Diz üstü", en: "three-quarter shot framed from the knees up" },
  { id: "waist", label: "Bel üstü", en: "medium shot framed from the waist up" },
  { id: "portrait", label: "Yakın portre", en: "close-up portrait framed from the chest up" },
];

export const EXPRESSIONS: readonly Opt[] = [
  AUTO,
  { id: "neutral", label: "Nötr", en: "neutral, calm facial expression" },
  { id: "slight_smile", label: "Hafif gülümseme", en: "subtle, slight closed-mouth smile" },
  { id: "smile", label: "Gülümseme", en: "warm, natural open smile" },
  { id: "confident", label: "Ciddi / kendinden emin", en: "serious, confident editorial expression" },
];

export const GAZES: readonly Opt[] = [
  AUTO,
  { id: "camera", label: "Kameraya", en: "looking directly into the camera" },
  { id: "side", label: "Yana", en: "looking off to the side" },
  { id: "down", label: "Aşağıya", en: "looking down softly" },
];

/** Rest of the outfit (everything that is not the product). */
export const OUTFITS: readonly Opt[] = [
  { id: "styled", label: "Ürüne uyumlu şık", en: "Style the rest of the outfit tastefully to complement the product, in colors that fit the brand palette." },
  { id: "neutral", label: "Ürünü öne çıkaran sade nötr", en: "Keep the rest of the outfit simple and neutral (plain basics in neutral tones) so the product stands out." },
  { id: "ref", label: "Mankenin referanstaki kıyafeti", en: "Keep the person's other clothing as in the reference images." },
];

/** A product use: slot = body area it occupies (for conflict checks), hand = needs a hand. */
export type Use = Opt & { slot?: "top" | "bottom" | "full" | "outer" | "garment" | "neck" | "feet" | "bag" | "acc"; hand?: boolean };

const KEEP = "Keep its exact color, pattern, texture and details.";
const fabric = (id: string, tr: string, en: string, slot: Use["slot"]): Use => ({
  id: `fabric_${id}`,
  label: `${tr} olarak dikilmiş`,
  en: `This FABRIC is tailored into a modern, well-fitted ${en} that the model wears. Preserve the fabric's exact color, pattern, weave and texture; only the cut is new.`,
  slot,
});

export const PRODUCT_TYPES: readonly { id: string; label: string; uses: readonly Use[] }[] = [
  {
    id: "fabric",
    label: "Kumaş",
    uses: [
      fabric("shirt", "Gömlek", "shirt", "top"),
      fabric("blouse", "Bluz", "blouse", "top"),
      fabric("dress", "Elbise", "dress", "full"),
      fabric("jacket", "Ceket", "jacket", "outer"),
      fabric("trousers", "Pantolon", "pair of trousers", "bottom"),
      fabric("skirt", "Etek", "skirt", "bottom"),
      fabric("suit", "Takım", "two-piece suit (jacket and trousers or skirt)", "full"),
      fabric("scarf", "Şal / eşarp", "scarf or shawl", "neck"),
      { id: "fabric_pattern", label: "Kalıptan dikilmiş (Kalıplar'dan seç)", en: "", slot: "garment" },
      { id: "fabric_drape", label: "Omzuna / koluna atılı", en: "This fabric (uncut, as a length of cloth) is elegantly draped over the model's shoulder and arm, showing its texture, weight and fall; it is not a garment.", slot: "neck" },
      { id: "fabric_hold", label: "Elinde top / kupon olarak", en: "The model holds this fabric as a folded bolt or cut piece in the hands, presenting its texture toward the camera.", hand: true },
      { id: "fabric_beside", label: "Yanında top olarak durur", en: "Rolls/bolts of this fabric stand or lie beside the model as separate objects." },
    ],
  },
  {
    id: "apparel",
    label: "Hazır giyim",
    uses: [
      { id: "apparel_wear", label: "Giyer", en: `The model WEARS this garment in the natural way for its type, replacing the corresponding clothing. ${KEEP}`, slot: "garment" },
      { id: "apparel_hold", label: "Elinde tutar", en: `The model holds this garment in the hands and presents it; it is not worn. ${KEEP}`, hand: true },
      { id: "apparel_hanger", label: "Yanında askıda", en: `This garment hangs on a hanger or rack beside the model; it is not worn. ${KEEP}` },
    ],
  },
  {
    id: "shoes",
    label: "Ayakkabı",
    uses: [
      { id: "shoes_wear", label: "Giyer", en: `The model WEARS these shoes, clearly visible. ${KEEP}`, slot: "feet" },
      { id: "shoes_hold", label: "Elinde tutar", en: `The model holds these shoes in the hand, presenting them. ${KEEP}`, hand: true },
      { id: "shoes_beside", label: "Yanında durur", en: `These shoes stand beside the model as a separate object. ${KEEP}` },
    ],
  },
  {
    id: "bag",
    label: "Çanta",
    uses: [
      { id: "bag_shoulder", label: "Omzunda", en: `The model carries this bag on the shoulder, clearly visible. ${KEEP}`, slot: "bag" },
      { id: "bag_hand", label: "Elinde", en: `The model carries this bag in the hand, clearly visible. ${KEEP}`, slot: "bag", hand: true },
      { id: "bag_cross", label: "Çapraz askılı", en: `The model wears this bag cross-body, clearly visible. ${KEEP}`, slot: "bag" },
      { id: "bag_beside", label: "Yanında", en: `This bag sits beside the model as a separate object. ${KEEP}` },
    ],
  },
  {
    id: "accessory",
    label: "Aksesuar / takı",
    uses: [
      { id: "acc_wear", label: "Takar", en: `The model wears this accessory or jewelry, clearly visible. ${KEEP}`, slot: "acc" },
      { id: "acc_hold", label: "Elinde gösterir", en: `The model holds this accessory in the hand and shows it toward the camera. ${KEEP}`, hand: true },
    ],
  },
  {
    id: "other",
    label: "Diğer ürün",
    uses: [
      { id: "other_hold", label: "Elinde tutar", en: "The model HOLDS this product in their hands and presents it toward the camera.", hand: true },
      { id: "other_use", label: "Kullanırken", en: "The model is naturally USING this product in the scene.", hand: true },
      { id: "other_beside", label: "Yanında durur", en: "The product stands beside the model as a separate object." },
    ],
  },
];

/** Flat list of all uses (+ auto) – used for validation and labels. */
export const WEAR_MODES: readonly Use[] = [
  { id: "auto", label: "Otomatik (yapay zekâ seçsin)", en: "Present this product with the model in the most natural way for its type." },
  ...PRODUCT_TYPES.flatMap((t) => t.uses),
];

/** v8 wear modes → v10 (type, use). */
export const LEGACY_WEAR: Record<string, [string, string]> = {
  top: ["apparel", "apparel_wear"],
  bottom: ["apparel", "apparel_wear"],
  full: ["apparel", "apparel_wear"],
  outer: ["apparel", "apparel_wear"],
  shoes: ["shoes", "shoes_wear"],
  accessory: ["accessory", "acc_wear"],
  bag: ["bag", "bag_shoulder"],
  hold: ["other", "other_hold"],
  drape: ["fabric", "fabric_drape"],
  beside: ["other", "other_beside"],
};

export function normalizeUse(id: string | null | undefined): string {
  if (!id) return "auto";
  if (LEGACY_WEAR[id]) return LEGACY_WEAR[id][1];
  return WEAR_MODES.some((m) => m.id === id) ? id : "auto";
}
export function useInfo(id: string | null | undefined): Use {
  const n = normalizeUse(id);
  return WEAR_MODES.find((m) => m.id === n)!;
}
export function usesFor(type: string | null | undefined): readonly Use[] {
  return PRODUCT_TYPES.find((t) => t.id === type)?.uses ?? [];
}
export function typeOfUse(id: string): string {
  return PRODUCT_TYPES.find((t) => t.uses.some((u) => u.id === id))?.id ?? "";
}
export function productTypeLabel(id: string | null | undefined) {
  return PRODUCT_TYPES.find((t) => t.id === id)?.label ?? "";
}
/** Cheap keyword guess from a description (no AI call). */
export function guessProductType(text: string): string {
  const t = text.toLocaleLowerCase("tr");
  if (/kumaş|keten|pamuklu|kadife|şifon|krep|saten|dokuma|poplin|gabardin|kot kumaş|metre|top kumaş|tül/.test(t)) return "fabric";
  if (/ayakkabı|bot|sneaker|terlik|sandalet|topuklu|çizme/.test(t)) return "shoes";
  if (/çanta|cüzdan|sırt çantası/.test(t)) return "bag";
  if (/kolye|küpe|yüzük|bileklik|saat|gözlük|şapka|kemer|takı|broş/.test(t)) return "accessory";
  if (/gömlek|elbise|ceket|pantolon|etek|tişört|t-shirt|kazak|hırka|mont|kaban|bluz|sweat|takım|yelek|tunik/.test(t)) return "apparel";
  return "";
}

/** Conflicts among chosen uses (+ pose); Turkish messages. */
export function useConflicts(uses: string[], pose?: string, slotOverride?: (string | undefined)[]): string[] {
  const out: string[] = [];
  const infos = uses.map(useInfo);
  const slots = infos.map((u, i) => slotOverride?.[i] ?? u.slot).filter(Boolean) as string[];
  const dup = [...new Set(slots.filter((s, i) => slots.indexOf(s) !== i && ["top", "bottom", "full", "outer", "feet"].includes(s)))];
  const slotTr: Record<string, string> = { top: "üst giyim", bottom: "alt giyim", full: "tam kıyafet", outer: "dış giyim", feet: "ayakkabı" };
  for (const d of dup) out.push(`İki ürün aynı yerde kullanılıyor (${slotTr[d]}).`);
  if (slots.includes("full") && (slots.includes("top") || slots.includes("bottom"))) out.push("Elbise/takım ile ayrıca üst veya alt giyim seçildi.");
  if (infos.filter((u) => u.hand).length > 2) out.push("İkiden fazla ürün elde tutuluyor.");
  if ((pose === "hands_pockets" || pose === "arms_crossed") && infos.some((u) => u.hand))
    out.push("Seçilen poz, ürünü elde tutmakla çelişiyor; sistem ürünü göstermeye öncelik verip pozu uyarlayacak.");
  return out;
}

export function optEn(list: readonly Opt[], id: string | null | undefined) {
  return list.find((o) => o.id === id)?.en ?? "";
}
export function optLabel(list: readonly Opt[], id: string | null | undefined) {
  return list.find((o) => o.id === id)?.label ?? "";
}

/** Garment pattern categories (shared Kalıplar library). */
export const PATTERN_CATEGORIES: readonly { id: string; label: string; en: string; slot: NonNullable<Use["slot"]> }[] = [
  { id: "skirt", label: "Etek", en: "skirt", slot: "bottom" },
  { id: "trousers", label: "Pantolon", en: "trousers", slot: "bottom" },
  { id: "dress", label: "Elbise", en: "dress", slot: "full" },
  { id: "suit", label: "Takım", en: "suit / set", slot: "full" },
  { id: "shirt", label: "Gömlek", en: "shirt", slot: "top" },
  { id: "blouse", label: "Bluz", en: "blouse", slot: "top" },
  { id: "jacket", label: "Ceket / dış giyim", en: "jacket", slot: "outer" },
  { id: "other", label: "Diğer", en: "garment", slot: "garment" },
];
export function patternCategory(id: string | null | undefined) {
  return PATTERN_CATEGORIES.find((c) => c.id === id) ?? PATTERN_CATEGORIES[PATTERN_CATEGORIES.length - 1];
}
export function guessPatternCategory(text: string): string {
  const t = text.toLocaleLowerCase("tr");
  const map: [RegExp, string][] = [
    [/etek|skirt/, "skirt"],
    [/pantolon|şort|jean|trouser|pants/, "trousers"],
    [/elbise|dress|tulum/, "dress"],
    [/takım|suit/, "suit"],
    [/gömlek|shirt/, "shirt"],
    [/bluz|blouse|tişört|t-shirt|kazak|sweat|tunik/, "blouse"],
    [/ceket|mont|kaban|blazer|jacket|yelek|trençkot|pardösü/, "jacket"],
  ];
  return map.find(([r]) => r.test(t))?.[1] ?? "other";
}

export type Styling = {
  pose?: string;
  framing?: string;
  expression?: string;
  gaze?: string;
  outfit?: string;
  wear?: Record<string, string>; // assetId -> wear mode override
  patterns?: Record<string, number>; // assetId -> pattern id (for fabric_pattern)
};

export function cleanStyling(v: unknown): Styling {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const pick = (list: readonly Opt[], x: unknown) => (typeof x === "string" && list.some((l) => l.id === x) && x !== "auto" ? x : undefined);
  const out: Styling = {};
  const pose = pick(POSES, o.pose);
  const framing = pick(FRAMINGS, o.framing);
  const expression = pick(EXPRESSIONS, o.expression);
  const gaze = pick(GAZES, o.gaze);
  const outfit = typeof o.outfit === "string" && OUTFITS.some((l) => l.id === o.outfit) ? (o.outfit as string) : undefined;
  if (pose) out.pose = pose;
  if (framing) out.framing = framing;
  if (expression) out.expression = expression;
  if (gaze) out.gaze = gaze;
  if (outfit) out.outfit = outfit;
  if (o.wear && typeof o.wear === "object") {
    const w: Record<string, string> = {};
    for (const [k, val] of Object.entries(o.wear as Record<string, unknown>))
      if (/^\d+$/.test(k) && typeof val === "string" && WEAR_MODES.some((m) => m.id === val) && val !== "auto") w[k] = val;
    if (Object.keys(w).length) out.wear = w;
  }
  if (o.patterns && typeof o.patterns === "object") {
    const pt: Record<string, number> = {};
    for (const [k, val] of Object.entries(o.patterns as Record<string, unknown>))
      if (/^\d+$/.test(k) && Number.isInteger(Number(val)) && Number(val) > 0) pt[k] = Number(val);
    if (Object.keys(pt).length) out.patterns = pt;
  }
  return out;
}

export const TYPE_EXAMPLE_MAX = 6;

/** Ready button texts (v16); "Diğer" lets the user type their own. */
export const CTA_PRESETS = [
  "Hemen İncele",
  "Sipariş Ver",
  "WhatsApp'tan Yaz",
  "Bilgi Al",
  "Numune İste",
  "Hemen Ara",
  "Fiyat Al",
  "Mağazamıza Bekleriz",
  "Fırsatı Kaçırma",
  "Detaylar Profilde",
] as const;

// ---------- v12: formats ----------

export type TextRules = {
  headline_template?: string; // e.g. "{urun} – %{indirim} İndirim"
  headline_max_words?: number;
  headline_upper?: boolean;
  subtext_max_words?: number;
  cta_options?: string[];
  /** v16: button text chosen by the user ("" + cta_none = no button). */
  cta_fixed?: string;
  cta_none?: boolean;
  caption_structure?: string;
  fixed_hashtags?: string[];
};

export function cleanTextRules(v: unknown): TextRules {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const r: TextRules = {};
  const str = (x: unknown, n: number) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, n) : "");
  const num = (x: unknown, lo: number, hi: number) => {
    const n = Math.round(Number(x));
    return Number.isFinite(n) && n >= lo && n <= hi ? n : undefined;
  };
  const list = (x: unknown, n: number, len: number, sep: RegExp = /[\n,]/) =>
    (Array.isArray(x) ? x.flatMap((i) => (typeof i === "string" ? i.split(sep) : [])) : typeof x === "string" ? x.split(sep) : [])
      .map((i) => str(i, len))
      .filter(Boolean)
      .slice(0, n);
  const t = str(o.headline_template, 120);
  if (t) r.headline_template = t;
  const hw = num(o.headline_max_words, 1, 12);
  if (hw) r.headline_max_words = hw;
  if (o.headline_upper === true) r.headline_upper = true;
  const sw = num(o.subtext_max_words, 1, 30);
  if (sw) r.subtext_max_words = sw;
  const cta = list(o.cta_options, 8, 40);
  if (cta.length) r.cta_options = cta;
  const cf = str(o.cta_fixed, 40);
  if (cf) r.cta_fixed = cf;
  else if (o.cta_none === true) r.cta_none = true;
  const cs = typeof o.caption_structure === "string" ? o.caption_structure.trim().slice(0, 600) : "";
  if (cs) r.caption_structure = cs;
  const tags = list(o.fixed_hashtags, 4, 40, /[\s,]+/)
    .map((h) => "#" + h.replace(/^#+/, "").replace(/\s+/g, ""))
    .filter((h) => h.length > 1);
  if (tags.length) r.fixed_hashtags = tags;
  return r;
}

export function hasTextRules(r: TextRules | null | undefined) {
  return !!r && Object.keys(r).length > 0;
}

/** Placeholders the system fills itself (no AI): {indirim}, {fiyat}. Others ({urun}, …) are filled by the AI. */
export const TEMPLATE_FIELDS = [
  { key: "urun", label: "ürün adı (yapay zekâ yazar)" },
  { key: "indirim", label: "indirim (Grafik öğelerdeki indirim)" },
  { key: "fiyat", label: "fiyat (Grafik öğelerdeki fiyat)" },
] as const;
