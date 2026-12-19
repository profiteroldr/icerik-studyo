import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { getBusiness, listTypeExamples, listTypeGuides } from "@/lib/repo";
import { chatText, getProvider } from "@/lib/providers";
import { getModelSettings } from "@/lib/settings";
import { toDataUrl } from "@/lib/storage";
import { COMPOSITIONS, CONTENT_TYPES, TEXT_POSITIONS, contentTypeLabel } from "@/lib/content";

type Ctx = { params: Promise<{ id: string }> };

const SYSTEM = `Bir markanın sosyal medya içeriklerini inceleyen kıdemli bir sanat yönetmeni ve metin yazarısın.
Görevin: ekteki örnek paylaşımlardan bu işletmenin belirli bir içerik türü için içerik türü rehberi çıkarmak.
Ürünleri, kişileri veya örneklerdeki metinleri kopyalanacak şeyler olarak tarif etme; tekrarlanabilir kuralları çıkar.
Yalnızca JSON döndür:
- guide_tr: Türkçe, en fazla 90 kelime, kısa cümleler. Şunları kapsa: kompozisyon ve kadraj (ürün nerede, boşluk oranı), arka plan ve ışık, renk kullanımı, yazının yeri/uzunluğu/tonu (başlık kaç kelime, iddialı mı bilgi verici mi), tipografi hissi, grafik öğeler (rozet, şerit, çerçeve, ikon) ve genel atmosfer.
- guide_en: the same rules in English, max 60 words, only visual rules (composition, background, light, colors, graphic feel). No text content.
- text_position: örneklerde yazının en sık durduğu bölge: "ust", "orta", "alt" ya da yazı yoksa "".
- composition: en yakın düzen: ${COMPOSITIONS.filter((c) => c.id !== "auto").map((c) => `"${c.id}" (${c.label})`).join(", ")} ya da emin değilsen "".`;

export const POST = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  const b = getBusiness(id);
  if (!b) throw new HttpError(404, "İşletme bulunamadı.");
  const body = (await req.json().catch(() => ({}))) as { content_type?: string };
  const type = String(body.content_type ?? "");
  if (!CONTENT_TYPES.some((t) => t.id === type)) throw new HttpError(400, "Geçersiz içerik türü.");
  const ex = listTypeExamples(id, type);
  if (!ex.length) throw new HttpError(400, "Önce bu türe en az bir örnek yükleyin.");
  const ms = getModelSettings();
  if (!ms.textModel || !ms.textProviderId) throw new HttpError(400, "Varsayılan profilde metin modeli yok.");
  const { text, cost } = await chatText({
    provider: getProvider(ms.textProviderId),
    model: ms.textModel,
    system: SYSTEM,
    user: `İşletme: ${b.name}${b.sector ? ` (${b.sector})` : ""}. İçerik türü: ${contentTypeLabel(type)}. ${ex.length} örnek paylaşım ekte.`,
    images: await Promise.all(ex.map((e) => toDataUrl(e.file, 768))),
    schema: "guide",
    reasoning: "low",
    maxTokens: 1200,
    tag: { business_id: id, kind: "type_guide" },
  });
  let r: { guide_tr?: string; guide_en?: string; text_position?: string; composition?: string };
  try {
    r = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  } catch {
    throw new HttpError(502, "Model geçerli bir rehber döndürmedi. Tekrar deneyin.");
  }
  const guide = String(r.guide_tr ?? "").replace(/\s+/g, " ").trim().slice(0, 1200);
  if (!guide) throw new HttpError(502, "Model rehber metni döndürmedi.");
  const pos = TEXT_POSITIONS.some((p) => p.id === r.text_position) ? String(r.text_position) : "";
  const comp = COMPOSITIONS.some((c) => c.id === r.composition && c.id !== "auto") ? String(r.composition) : "";
  getDb()
    .prepare(
      `INSERT INTO type_guides (business_id, content_type, guide, guide_en, text_position, composition, example_count, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(business_id, content_type) DO UPDATE SET guide = excluded.guide, guide_en = excluded.guide_en,
         text_position = excluded.text_position, composition = excluded.composition, example_count = excluded.example_count, updated_at = datetime('now')`
    )
    .run(id, type, guide, String(r.guide_en ?? "").replace(/\s+/g, " ").trim().slice(0, 700), pos, comp, ex.length);
  return json({ examples: listTypeExamples(id), guides: listTypeGuides(id), cost });
});
