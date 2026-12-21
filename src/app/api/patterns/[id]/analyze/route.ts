import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { getPattern } from "@/lib/repo";
import { chatText, getProvider } from "@/lib/providers";
import { getModelSettings } from "@/lib/settings";
import { toDataUrl } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

const PROMPT = `Bir modelist gibi kıyafet kalıbı tarif ediyorsun.
Ekteki kıyafetin YALNIZCA kesimini ve biçimini Türkçe, en fazla 20 kelimeyle yaz: kıyafet türü, boy, bel/yaka, kesim (A kesim, kalem, pileli, bol, dar…), kol ve belirgin detaylar (pile, yırtmaç, cep, düğme).
Rengi, deseni ve kumaşı YAZMA. Yalnızca tanımı yaz.`;

/** One-time cut description (editable). Sent as text so the cut is clear even if the image is busy. */
export const POST = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  const p = getPattern(id);
  if (!p) throw new HttpError(404, "Kalıp bulunamadı.");
  const ms = getModelSettings();
  if (!ms.textModel || !ms.textProviderId) throw new HttpError(400, "Varsayılan profilde metin modeli yok.");
  const { text } = await chatText({
    provider: getProvider(ms.textProviderId),
    model: ms.textModel,
    system: PROMPT,
    user: `Kalıp adı: ${p.name}.`,
    images: [await toDataUrl(p.file, 768)],
    reasoning: "low",
    maxTokens: 300,
    tag: { business_id: null, kind: "pattern" },
  });
  const description = text.replace(/\s+/g, " ").trim().replace(/^["']|["']$/g, "").slice(0, 400);
  if (!description) throw new HttpError(502, "Model tanım döndürmedi.");
  getDb().prepare("UPDATE patterns SET description = ? WHERE id = ?").run(description, id);
  return json(getPattern(id));
});
