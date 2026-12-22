import { HttpError, json, route } from "@/lib/http";
import { getGenSettings, getMannequinPrompts, getModelSettings, getPrompts, setSetting } from "@/lib/settings";
import { DEFAULT_MANNEQUIN_PROMPTS } from "@/lib/mannequinPrompts";
import { FONT_SETS } from "@/lib/fonts";
import { CONTENT_TYPES, DEFAULT_SYSTEM_PROMPT, DEFAULT_TYPE_PROMPTS } from "@/lib/content";
import { getDb } from "@/lib/db";

export const GET = route(async () => {
  return json({
    models: getModelSettings(),
    gen: getGenSettings(),
    fonts: FONT_SETS.map((f) => ({ id: f.id, label: f.label, head: f.head.file, body: f.body.file })),
    prompts: getPrompts(),
    mannequinPrompts: getMannequinPrompts(),
    defaults: { system: DEFAULT_SYSTEM_PROMPT, types: DEFAULT_TYPE_PROMPTS, mannequin: DEFAULT_MANNEQUIN_PROMPTS },
  });
});

export const PUT = route(async (req) => {
  const b = await req.json();
  if (b.models) {
    const m = b.models;
    const check = (id: unknown) => {
      if (id === null || id === "" || id === undefined) return null;
      const n = Number(id);
      if (!getDb().prepare("SELECT 1 FROM providers WHERE id = ?").get(n)) throw new HttpError(400, "Sağlayıcı bulunamadı.");
      return String(n);
    };
    setSetting("model.text.provider", check(m.textProviderId));
    setSetting("model.text.id", String(m.textModel ?? "").trim() || null);
    setSetting("model.image.provider", check(m.imageProviderId));
    setSetting("model.image.id", String(m.imageModel ?? "").trim() || null);
  }
  if (b.gen) {
    const g = b.gen;
    if ("reasoning" in g) setSetting("gen.reasoning", g.reasoning === "default" ? "default" : "low");
    if ("sendImages" in g) setSetting("gen.sendImages", g.sendImages ? "1" : "0");
    if ("imageSize" in g) setSetting("gen.imageSize", g.imageSize === "2K" ? "2K" : "1K");
    if ("qc" in g) setSetting("gen.qc", g.qc ? "1" : "0");
    if ("enhance" in g) setSetting("gen.enhance", g.enhance ? "1" : "0");
    if ("styleImage" in g) setSetting("gen.styleImage", g.styleImage ? "1" : "0");
    if ("formatRetry" in g) setSetting("gen.formatRetry", g.formatRetry ? "1" : "0");
  }
  if (b.prompts) {
    const p = b.prompts;
    if ("system" in p) setSetting("prompt.system", typeof p.system === "string" && p.system.trim() ? p.system : null);
    if (p.types)
      for (const t of CONTENT_TYPES)
        if (t.id in p.types) {
          const v = p.types[t.id];
          setSetting(`prompt.type.${t.id}`, typeof v === "string" && v.trim() ? v : null);
        }
  }
  if (b.mannequinPrompts && typeof b.mannequinPrompts === "object") {
    for (const k of Object.keys(DEFAULT_MANNEQUIN_PROMPTS)) {
      if (!(k in b.mannequinPrompts)) continue;
      const v = b.mannequinPrompts[k];
      setSetting(`prompt.mannequin.${k}`, typeof v === "string" && v.trim() ? v.slice(0, 20000) : null);
    }
  }
  return json({ ok: true });
});
