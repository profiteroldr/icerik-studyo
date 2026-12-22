import { getDb } from "@/lib/db";
import { HttpError, json, route } from "@/lib/http";
import { generateMannequinSheets } from "@/lib/mannequinCreate";
import { MANNEQUIN_FIELDS, specSummary, type MannequinSpec } from "@/lib/mannequinPrompts";
import { getModelSettings } from "@/lib/settings";

/** "Manken yarat": store the spec, then generate the four reference sheets in the background. */
export const POST = route(async (req) => {
  const b = (await req.json()) as { name?: string; spec?: Record<string, unknown> };
  const name = String(b.name ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!name) throw new HttpError(400, "Manken adı girin.");
  const ms = getModelSettings();
  if (!ms.imageModel || !ms.imageProviderId) throw new HttpError(400, "Ayarlar'da varsayılan profile bir görsel modeli seçin.");
  const raw = (b.spec ?? {}) as Record<string, unknown>;
  const spec: MannequinSpec = { model_id: name };
  for (const f of MANNEQUIN_FIELDS) {
    const v = raw[f.key];
    if (typeof v === "string" && f.options.some((o) => o.id === v)) spec[f.key] = v;
  }
  if (typeof raw.extra === "string" && raw.extra.trim()) spec.extra = raw.extra.trim().slice(0, 300);
  const id = Number(
    getDb()
      .prepare("INSERT INTO mannequins (name, notes, spec, status, step) VALUES (?, ?, ?, 'creating', 'Sırada')")
      .run(name, specSummary(spec), JSON.stringify(spec)).lastInsertRowid
  );
  generateMannequinSheets(id);
  return json({ id });
});
