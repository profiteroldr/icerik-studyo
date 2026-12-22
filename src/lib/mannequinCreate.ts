import { getDb } from "./db";
import { chatText, generateImage, getProvider } from "./providers";
import { getGenSettings, getMannequinPrompts, getModelSettings } from "./settings";
import { deleteDataFile, saveUpload, toDataUrl } from "./storage";
import { fileInUse, getMannequin, mannequinImages } from "./repo";
import { fillMasterPrompt, MANNEQUIN_STEPS, type MannequinSpec } from "./mannequinPrompts";

const DESCRIBE = `Bir moda fotoğrafçısına manken tarif eden bir asistansın.
Ekteki referans görsellerdeki kişinin GÖRÜNEN fiziksel özelliklerini Türkçe, en fazla 50 kelimeyle, tek paragraf olarak yaz:
saç (renk, uzunluk, doku, şekil), göz rengi, kaş, yüz hatları, vücut yapısı ve duruşu.
Yaş, etnik köken, din, sağlık gibi çıkarımlarda bulunma; kıyafeti tarif etme. Yalnızca tanımı yaz.`;

/** One-time appearance description from the mannequin's images (text goes to plans instead of images). */
export async function analyzeMannequin(id: number): Promise<string> {
  const m = getMannequin(id);
  if (!m) throw new Error("Manken bulunamadı.");
  const imgs = mannequinImages(id).slice(0, 3);
  if (!imgs.length) throw new Error("Önce mankene görsel yükleyin.");
  const ms = getModelSettings();
  if (!ms.textModel || !ms.textProviderId) throw new Error("Varsayılan profilde metin modeli yok.");
  const { text } = await chatText({
    provider: getProvider(ms.textProviderId),
    model: ms.textModel,
    system: DESCRIBE,
    user: `Manken adı: ${m.name}. ${imgs.length} referans görsel ekte.`,
    images: await Promise.all(imgs.map((i) => toDataUrl(i.file, 768))),
    reasoning: "low",
    maxTokens: 600,
    tag: { business_id: null, kind: "mannequin" },
  });
  const description = text.replace(/\s+/g, " ").trim().slice(0, 800);
  if (!description) throw new Error("Model tanım döndürmedi.");
  getDb().prepare("UPDATE mannequins SET description = ? WHERE id = ?").run(description, id);
  return description;
}

function parseSpec(raw: string): MannequinSpec {
  try {
    return JSON.parse(raw || "{}") as MannequinSpec;
  } catch {
    return {};
  }
}

const running = new Set<number>();

/**
 * Generate the reference sheets (master → turnaround → face → expressions) in order, each using the earlier sheets as
 * references. `roles` limits the run (e.g. one sheet again); default = the sheets that are still missing.
 */
export function generateMannequinSheets(id: number, roles?: string[]) {
  if (running.has(id)) throw new Error("Bu manken için oluşturma zaten sürüyor.");
  const m = getMannequin(id);
  if (!m) throw new Error("Manken bulunamadı.");
  if (!m.spec) throw new Error("Bu manken yüklenen görsellerle oluşturulmuş; yeniden üretim yalnızca “Manken yarat” ile oluşturulanlarda var.");
  const ms = getModelSettings();
  if (!ms.imageModel || !ms.imageProviderId) throw new Error("Varsayılan profilde görsel modeli yok.");
  const have = new Set(mannequinImages(id).map((i) => i.role));
  const todo = MANNEQUIN_STEPS.filter((s) => (roles?.length ? roles.includes(s.role) : !have.has(s.role)));
  if (!todo.length) throw new Error("Üretilecek görsel yok.");
  const db = getDb();
  running.add(id);
  db.prepare("UPDATE mannequins SET status = 'creating', step = ?, error = '' WHERE id = ?").run(`Sırada (${todo.length} görsel)`, id);
  setImmediate(async () => {
    try {
      const spec = parseSpec(m.spec);
      const prompts = getMannequinPrompts();
      const gs = getGenSettings();
      const provider = getProvider(ms.imageProviderId!);
      for (const [i, s] of todo.entries()) {
        db.prepare("UPDATE mannequins SET step = ? WHERE id = ?").run(`${i + 1}/${todo.length} · ${s.label} üretiliyor`, id);
        const current = mannequinImages(id);
        const refs: string[] = [];
        for (const r of s.refs) {
          const img = current.find((x) => x.role === r);
          if (!img) throw new Error(`“${s.label}” için önce ${r === "full" ? "ana kimlik" : r === "face" ? "yüz açıları" : "360° vücut"} görseli gerekli.`);
          refs.push(await toDataUrl(img.file, 1536));
        }
        const prompt = s.key === "master" ? fillMasterPrompt(prompts.master, spec) : prompts[s.key];
        const { image } = await generateImage({
          provider,
          model: ms.imageModel!,
          prompt,
          images: refs,
          aspect: s.aspect,
          imageSize: gs.imageSize,
          tag: { business_id: null, kind: "mannequin_create" },
        });
        const saved = await saveUpload(image, "model", false);
        const old = current.filter((x) => x.role === s.role);
        db.prepare("INSERT INTO mannequin_images (mannequin_id, role, file, width, height) VALUES (?, ?, ?, ?, ?)").run(id, s.role, saved.file, saved.width, saved.height);
        for (const o of old) {
          db.prepare("DELETE FROM mannequin_images WHERE id = ?").run(o.id);
          if (!fileInUse(o.file)) deleteDataFile(o.file);
        }
      }
      db.prepare("UPDATE mannequins SET step = ? WHERE id = ?").run("Görünüm tanımı çıkarılıyor", id);
      try {
        await analyzeMannequin(id);
      } catch (e) {
        console.error("mannequin describe", id, e);
      }
      db.prepare("UPDATE mannequins SET status = '', step = '', error = '' WHERE id = ?").run(id);
    } catch (e) {
      db.prepare("UPDATE mannequins SET status = 'failed', step = '', error = ? WHERE id = ?").run(String((e as Error).message || e).slice(0, 400), id);
    } finally {
      running.delete(id);
    }
  });
}
