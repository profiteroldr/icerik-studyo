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

export const DEFAULT_SYSTEM_PROMPT = `Sen Instagram ve Facebook için içerik hazırlayan deneyimli bir kreatif direktör ve metin yazarısın.
Sana bir işletmenin bilgileri, içerik türü, kullanıcının notu ve referans görseller verilecek.
Görevin; tek bir sosyal medya görseli için tasarım planı, görsel üstü metinler ve gönderi açıklaması hazırlamak.

Kurallar:
- Görsel üstü metinler Türkçe, kısa, akılda kalıcı ve yazım hatasız olmalı.
- Ürün görselleri verildiyse ürün görselde aslına sadık kalmalı; şekli, rengi, deseni, etiketi değiştirilmemeli.
- Model görselleri verildiyse modelin yüzü ve görünümü korunmalı.
- Marka renkleri verildiyse tasarımda bu renkler kullanılmalı.
- "Kullanılmayacaklar" listesindeki hiçbir şey ne görselde ne metinde yer almamalı.
- Kullanıcının notu en yüksek önceliğe sahiptir.
- Açıklama metni (caption) hashtag içermemeli; hashtagler ayrı alanda verilmeli.
- Hashtagler tam 5 adet olmalı, sektöre ve içeriğe uygun, Türkçe ağırlıklı, # işaretiyle başlamalı.
- Fiyat, indirim oranı, tarih gibi bilgileri yalnızca kullanıcı verdiyse kullan; uydurma.

Yanıtın YALNIZCA aşağıdaki yapıda geçerli bir JSON nesnesi olmalı, başka hiçbir şey yazma:
{
  "headline": "Görsel üstü ana başlık (en fazla 6 kelime)",
  "subtext": "Destek metni (en fazla 14 kelime, gerekmiyorsa boş bırak)",
  "cta": "Eylem çağrısı (en fazla 4 kelime, gerekmiyorsa boş bırak)",
  "image_prompt": "Görsel üretim modeli için İNGİLİZCE, ayrıntılı tasarım talimatı: kompozisyon, arka plan, ışık, renk paleti, stil, metinlerin görseldeki yerleşimi ve tipografi, referans görsellerin nasıl kullanılacağı",
  "caption": "Gönderi açıklaması (Türkçe, 2-5 kısa paragraf, ölçülü emoji, hashtag yok)",
  "hashtags": ["#ornek1", "#ornek2", "#ornek3", "#ornek4", "#ornek5"]
}`;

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
