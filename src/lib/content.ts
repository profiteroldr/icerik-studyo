export const CONTENT_TYPES = [
  { id: "reklam", label: "Reklam" },
  { id: "tanitim", label: "Tanıtım" },
  { id: "bilgi", label: "Bilgi" },
  { id: "kampanya", label: "Kampanya / İndirim" },
  { id: "ozel_gun", label: "Özel Gün" },
] as const;
export type ContentType = (typeof CONTENT_TYPES)[number]["id"];

export const ASPECTS = [
  { id: "3:4", label: "3:4 · Gönderi", w: 1080, h: 1440 },
  { id: "4:5", label: "4:5 · Gönderi", w: 1080, h: 1350 },
  { id: "1:1", label: "1:1 · Kare", w: 1080, h: 1080 },
  { id: "9:16", label: "9:16 · Hikâye / Reels", w: 1080, h: 1920 },
] as const;
export type Aspect = (typeof ASPECTS)[number]["id"];
export const DEFAULT_ASPECT: Aspect = "3:4";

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
  { id: "model", label: "Model" },
  { id: "logo", label: "Logo" },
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
