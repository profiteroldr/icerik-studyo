import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { getMannequin, mannequinImages } from "@/lib/repo";
import { chatText, getProvider } from "@/lib/providers";
import { getModelSettings } from "@/lib/settings";
import { toDataUrl } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

const PROMPT = `Bir moda fotoğrafçısına manken tarif eden bir asistansın.
Ekteki referans görsellerdeki kişinin GÖRÜNEN fiziksel özelliklerini Türkçe, en fazla 50 kelimeyle, tek paragraf olarak yaz:
saç (renk, uzunluk, doku, şekil), göz rengi, kaş, yüz hatları, vücut yapısı ve duruşu.
Yaş, etnik köken, din, sağlık gibi çıkarımlarda bulunma; kıyafeti tarif etme. Yalnızca tanımı yaz.`;

/** One-time appearance description (editable). Used as text in plans instead of sending images. */
export const POST = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  const m = getMannequin(id);
  if (!m) throw new HttpError(404, "Manken bulunamadı.");
  const imgs = mannequinImages(id).slice(0, 3);
  if (!imgs.length) throw new HttpError(400, "Önce mankene görsel yükleyin.");
  const ms = getModelSettings();
  if (!ms.textModel || !ms.textProviderId) throw new HttpError(400, "Varsayılan profilde metin modeli yok.");
  const { text } = await chatText({
    provider: getProvider(ms.textProviderId),
    model: ms.textModel,
    system: PROMPT,
    user: `Manken adı: ${m.name}. ${imgs.length} referans görsel ekte.`,
    images: await Promise.all(imgs.map((i) => toDataUrl(i.file, 768))),
    reasoning: "low",
    maxTokens: 600,
    tag: { business_id: null, kind: "mannequin" },
  });
  const description = text.replace(/\s+/g, " ").trim().slice(0, 800);
  if (!description) throw new HttpError(502, "Model tanım döndürmedi.");
  getDb().prepare("UPDATE mannequins SET description = ? WHERE id = ?").run(description, id);
  return json({ description });
});
