import { HttpError, json, route } from "@/lib/http";
import { getModelSettings, getPrompts, setSetting } from "@/lib/settings";
import { CONTENT_TYPES, DEFAULT_SYSTEM_PROMPT, DEFAULT_TYPE_PROMPTS } from "@/lib/content";
import { getDb } from "@/lib/db";

export const GET = route(async () => {
  return json({
    models: getModelSettings(),
    prompts: getPrompts(),
    defaults: { system: DEFAULT_SYSTEM_PROMPT, types: DEFAULT_TYPE_PROMPTS },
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
  return json({ ok: true });
});
