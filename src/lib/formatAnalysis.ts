import { getDb } from "./db";
import { chatText, getProvider } from "./providers";
import { getModelSettings } from "./settings";
import { toDataUrl } from "./storage";
import { getBusiness, getFormat } from "./repo";
import { COMPOSITIONS, CONTENT_TYPES, PANEL_SIDES, TEXT_POSITIONS } from "./content";

const SYSTEM = `Bir markanın sosyal medya paylaşımını inceleyen kıdemli bir sanat yönetmeni ve metin yazarısın.
Ekteki paylaşım bu işletmenin FORMATI olarak kullanılacak: yeni içerikler aynı düzen ve tarzda üretilecek.
Ürünleri, kişileri ve görseldeki metinleri kopyalanacak şeyler olarak tarif etme; tekrarlanabilir kuralları çıkar.
Yalnızca JSON döndür:
- name: formata 2-3 kelimelik Türkçe kısa ad (ör. "İndirim kartı", "Yeni ürün tanıtımı").
- content_type: ${CONTENT_TYPES.map((c) => `"${c.id}" (${c.label})`).join(", ")} içinden en uygunu.
- composition: ${COMPOSITIONS.filter((c) => c.id !== "auto").map((c) => `"${c.id}" (${c.label})`).join(", ")} içinden en yakını ya da "auto".
- text_position: yazının en çok durduğu bölge: "ust", "orta" ya da "alt".
- summary_tr: Türkçe, en fazla 90 kelime, kısa cümleler: düzen ve kadraj (ürün nerede, boşluk), arka plan ve ışık, renkler, yazı (başlık kaç kelime, büyük harf mi, tonu, alt metin ve CTA tarzı), grafik öğeler (rozet, şerit, çerçeve, ikon), genel atmosfer.
- full_design: örnek bir GRAFİK TASARIM ise (başlığın yanında ikonlu kutular, madde satırları, buton, rozet gibi birden fazla yazı/grafik bloğu varsa) "1"; yalnızca fotoğraf ve en fazla kısa bir başlıktan oluşuyorsa "0".
- panel_side: yazı bloklarının (başlık, maddeler, buton) toplandığı taraf: "sol", "sag", "ust" ya da "alt".
- summary_en: the same as visual rules in English, max 60 words (layout, framing, product placement and scale, background, lighting, colors, graphic feel). No text content.`;

/** Analyze one format image once and store its summary (no-op if nothing to analyze with). */
export async function analyzeFormat(id: number) {
  const f = getFormat(id);
  if (!f) return;
  const db = getDb();
  const ms = getModelSettings();
  if (!ms.textModel || !ms.textProviderId) {
    db.prepare("UPDATE formats SET status = 'failed' WHERE id = ?").run(id);
    throw new Error("Varsayılan profilde metin modeli yok.");
  }
  db.prepare("UPDATE formats SET status = 'pending' WHERE id = ?").run(id);
  const b = getBusiness(f.business_id);
  try {
    const { text } = await chatText({
      provider: getProvider(ms.textProviderId),
      model: ms.textModel,
      system: SYSTEM,
      user: `İşletme: ${b?.name ?? ""}${b?.sector ? ` (${b.sector})` : ""}. Format paylaşımı ekte.`,
      images: [await toDataUrl(f.file, 768)],
      schema: "format",
      reasoning: "low",
      maxTokens: 1200,
      tag: { business_id: f.business_id, kind: "format" },
    });
    const r = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as Record<string, string>;
    const clean = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
    const summary = clean(r.summary_tr, 1200);
    if (!summary) throw new Error("Model özet döndürmedi.");
    const cur = getFormat(id)!;
    // Keep a name the user already changed; replace only auto names.
    const name = /^(Format|.+ \d+)$/.test(cur.name) && clean(r.name, 40) ? clean(r.name, 40) : cur.name;
    db.prepare(
      "UPDATE formats SET name = ?, content_type = ?, composition = ?, text_position = ?, summary = ?, summary_en = ?, full_design = ?, panel_side = ?, status = 'done' WHERE id = ?"
    ).run(
      name,
      CONTENT_TYPES.some((c) => c.id === r.content_type) ? r.content_type : cur.content_type,
      COMPOSITIONS.some((c) => c.id === r.composition) ? r.composition : "auto",
      TEXT_POSITIONS.some((t) => t.id === r.text_position) ? r.text_position : cur.text_position,
      summary,
      clean(r.summary_en, 700),
      String(r.full_design).trim() === "1" ? 1 : 0,
      PANEL_SIDES.some((p) => p.id === r.panel_side) ? r.panel_side : cur.panel_side,
      id
    );
  } catch (e) {
    db.prepare("UPDATE formats SET status = 'failed' WHERE id = ?").run(id);
    throw e;
  }
}

/** Fire-and-forget analysis for freshly uploaded formats (UI polls the list). */
export function analyzeFormatsLater(ids: number[]) {
  setImmediate(async () => {
    for (const id of ids) {
      try {
        await analyzeFormat(id);
      } catch (e) {
        console.error("format analysis", id, e);
      }
    }
  });
}
