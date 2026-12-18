import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { getBusiness, listAssets } from "@/lib/repo";
import { chatText, getProvider } from "@/lib/providers";
import { getModelSettings, getSetting, setSetting } from "@/lib/settings";
import { toDataUrl } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

const PROMPT = `Bir markanın beğendiği sosyal medya paylaşımlarını inceleyen bir sanat yönetmenisin.
Ekteki görsellerin ORTAK görsel dilini Türkçe olarak en fazla 70 kelimeyle özetle:
kompozisyon ve kadraj, ışık, renk kullanımı ve tonlar, arka plan tercihi, tipografi hissi, genel atmosfer.
İçerikteki ürünleri veya kişileri değil, stili tarif et. Madde işareti kullanma, tek paragraf yaz.`;

/** Analyse the business's style examples once and store a short, editable summary. */
export const POST = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  const b = getBusiness(id);
  if (!b) throw new HttpError(404, "İşletme bulunamadı.");
  const styles = listAssets(id).filter((a) => a.kind === "style").slice(0, 3);
  if (!styles.length) throw new HttpError(400, "Önce en az bir stil örneği yükleyin.");
  const ms = getModelSettings();
  if (!ms.textModel || !ms.textProviderId) throw new HttpError(400, "Varsayılan profilde metin modeli yok.");
  const { text, cost } = await chatText({
    provider: getProvider(ms.textProviderId),
    model: ms.textModel,
    system: PROMPT,
    user: `İşletme: ${b.name}${b.sector ? ` (${b.sector})` : ""}. ${styles.length} örnek görsel ekte.`,
    images: await Promise.all(styles.map((s) => toDataUrl(s.file, 768))),
    reasoning: "low",
    maxTokens: 700,
    tag: { business_id: id, kind: "style" },
  });
  const summary = text.replace(/\s+/g, " ").trim().slice(0, 800);
  if (!summary) throw new HttpError(502, "Model stil özeti döndürmedi.");
  getDb().prepare("UPDATE businesses SET style_summary = ?, updated_at = datetime('now') WHERE id = ?").run(summary, id);
  setSetting("cost.analysis", String(Number(getSetting("cost.analysis") ?? 0) + cost));
  return json({ style_summary: summary, cost });
});
