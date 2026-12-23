import { getDb } from "./db";
import { decrypt } from "./crypto";
import { dataUrlToBuffer } from "./storage";
import type { ProviderType } from "./content";
import { googleUsage, logUsage, oaUsage, UsageTag } from "./usage";

export type Provider = { id: number; name: string; type: ProviderType; baseUrl: string; apiKey: string };
export type ModelInfo = { id: string; name: string; outputs?: string[]; inputs?: string[]; price?: string; sort?: number };

type Row = { id: number; name: string; type: ProviderType; base_url: string; api_key_enc: string };

export function getProvider(id: number | null): Provider {
  if (!id) throw new Error("Ayarlar'da sağlayıcı ve model seçilmemiş.");
  const r = getDb().prepare("SELECT * FROM providers WHERE id = ?").get(id) as Row | undefined;
  if (!r) throw new Error("Seçili sağlayıcı bulunamadı. Ayarlar'ı kontrol edin.");
  return { id: r.id, name: r.name, type: r.type, baseUrl: r.base_url.replace(/\/+$/, ""), apiKey: decrypt(r.api_key_enc) };
}

const TEXT_TIMEOUT = 150_000;
const IMAGE_TIMEOUT = 240_000;

async function readError(res: Response): Promise<string> {
  const body = await res.text();
  try {
    const j = JSON.parse(body);
    const msg = j?.error?.message || j?.error || j?.message;
    if (msg) return `${res.status}: ${typeof msg === "string" ? msg : JSON.stringify(msg)}`;
  } catch {}
  return `${res.status}: ${body.slice(0, 300)}`;
}

function oaHeaders(p: Provider): Record<string, string> {
  const h: Record<string, string> = { Authorization: `Bearer ${p.apiKey}`, "Content-Type": "application/json" };
  if (p.type === "openrouter") {
    h["HTTP-Referer"] = process.env.APP_URL || "https://icerik.girisimcell.com.tr";
    h["X-Title"] = "Icerik Uretim";
  }
  return h;
}

function splitDataUrl(url: string) {
  const m = url.match(/^data:([^;]+);base64,(.*)$/s);
  if (!m) throw new Error("Geçersiz görsel verisi.");
  return { mimeType: m[1], data: m[2] };
}

function messageText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content))
    return content
      .map((c) => (typeof c === "string" ? c : c?.text ?? ""))
      .join("");
  return "";
}

// ---------- model lists ----------

const modelCache = new Map<string, { at: number; list: ModelInfo[] }>();

export async function listModels(p: Provider): Promise<ModelInfo[]> {
  const cacheKey = `${p.id}:${p.baseUrl}`;
  const hit = modelCache.get(cacheKey);
  if (hit && Date.now() - hit.at < 3600_000) return hit.list;
  let list: ModelInfo[] = [];
  if (p.type === "google") {
    const res = await fetch(`${p.baseUrl}/models?pageSize=1000`, { headers: { "x-goog-api-key": p.apiKey } });
    if (!res.ok) throw new Error(await readError(res));
    const j = await res.json();
    list = (j.models ?? [])
      .filter((m: { supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m: { name: string; displayName?: string }) => {
        const id = m.name.replace(/^models\//, "");
        const isImage = /image/i.test(id);
        return { id, name: m.displayName || id, outputs: isImage ? ["image", "text"] : ["text"], inputs: ["text", "image"] };
      });
  } else {
    const res = await fetch(`${p.baseUrl}/models`, { headers: oaHeaders(p) });
    if (!res.ok) throw new Error(await readError(res));
    const j = await res.json();
    list = (j.data ?? []).map(
      (m: {
        id: string;
        name?: string;
        architecture?: { input_modalities?: string[]; output_modalities?: string[] };
        pricing?: { prompt?: string; completion?: string; image?: string; request?: string };
      }) => {
        let price: string | undefined;
        let sort: number | undefined;
        const perImage = Number(m.pricing?.image ?? 0) || Number(m.pricing?.request ?? 0);
        if (m.pricing?.prompt && Number(m.pricing.prompt) + Number(m.pricing.completion ?? 0) > 0) {
          const inM = Number(m.pricing.prompt) * 1e6;
          const outM = Number(m.pricing.completion ?? 0) * 1e6;
          price = `$${inM.toFixed(2)} / $${outM.toFixed(2)} (1M token)`;
          sort = inM + outM;
        } else if (perImage > 0) {
          price = `$${perImage.toFixed(3)} / görsel`;
          sort = perImage * 1000;
        } else if (m.pricing?.prompt !== undefined) {
          price = "Ücretsiz";
          sort = 0;
        }
        return {
          id: m.id,
          name: m.name || m.id,
          inputs: m.architecture?.input_modalities,
          outputs: m.architecture?.output_modalities,
          price,
          sort,
        };
      }
    );
  }
  list.sort((a, b) => a.name.localeCompare(b.name));
  modelCache.set(cacheKey, { at: Date.now(), list });
  return list;
}

export function clearModelCache() {
  modelCache.clear();
}

export async function testProvider(p: Provider): Promise<string> {
  if (p.type === "openrouter") {
    const res = await fetch(`${p.baseUrl}/key`, { headers: oaHeaders(p) });
    if (!res.ok) throw new Error(await readError(res));
    const j = await res.json();
    const d = j.data ?? {};
    const parts = ["Bağlantı başarılı."];
    if (typeof d.usage === "number") parts.push(`Kullanım: $${d.usage.toFixed(4)}`);
    if (typeof d.limit_remaining === "number") parts.push(`Kalan limit: $${d.limit_remaining.toFixed(2)}`);
    return parts.join(" ");
  }
  clearModelCache();
  const list = await listModels(p);
  return `Bağlantı başarılı. ${list.length} model bulundu.`;
}

// ---------- text ----------

export const PLAN_FIELDS = ["headline", "subtext", "cta", "image_prompt", "caption", "hashtags"] as const;

const OA_PLAN_SCHEMA = {
  type: "json_schema",
  json_schema: {
    name: "content_plan",
    strict: true,
    schema: {
      type: "object",
      properties: {
        headline: { type: "string" },
        subtext: { type: "string" },
        cta: { type: "string" },
        image_prompt: { type: "string" },
        caption: { type: "string" },
        hashtags: { type: "array", items: { type: "string" } },
      },
      required: [...PLAN_FIELDS],
      additionalProperties: false,
    },
  },
};

const GOOGLE_PLAN_SCHEMA = {
  type: "OBJECT",
  properties: {
    headline: { type: "STRING" },
    subtext: { type: "STRING" },
    cta: { type: "STRING" },
    image_prompt: { type: "STRING" },
    caption: { type: "STRING" },
    hashtags: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: [...PLAN_FIELDS],
};

const PLAN_ITEM_OA = (OA_PLAN_SCHEMA.json_schema as { schema: Record<string, unknown> }).schema;

const GUIDE_PROPS = ["guide_tr", "guide_en", "text_position", "composition"];
const FORMAT_PROPS = ["name", "content_type", "composition", "text_position", "full_design", "panel_side", "summary_tr", "summary_en"];
const OA_SCHEMAS: Record<string, unknown> = {
  plan: OA_PLAN_SCHEMA,
  format: {
    type: "json_schema",
    json_schema: {
      name: "post_format",
      strict: true,
      schema: { type: "object", properties: Object.fromEntries(FORMAT_PROPS.map((k) => [k, { type: "string" }])), required: FORMAT_PROPS, additionalProperties: false },
    },
  },
  guide: {
    type: "json_schema",
    json_schema: {
      name: "type_guide",
      strict: true,
      schema: { type: "object", properties: Object.fromEntries(GUIDE_PROPS.map((k) => [k, { type: "string" }])), required: GUIDE_PROPS, additionalProperties: false },
    },
  },
  series: {
    type: "json_schema",
    json_schema: {
      name: "content_series",
      strict: true,
      schema: { type: "object", properties: { plans: { type: "array", items: PLAN_ITEM_OA } }, required: ["plans"], additionalProperties: false },
    },
  },
  qc: {
    type: "json_schema",
    json_schema: {
      name: "quality_check",
      strict: true,
      schema: {
        type: "object",
        properties: { ok: { type: "boolean" }, issues: { type: "array", items: { type: "string" } } },
        required: ["ok", "issues"],
        additionalProperties: false,
      },
    },
  },
};

const GOOGLE_SCHEMAS: Record<string, unknown> = {
  plan: GOOGLE_PLAN_SCHEMA,
  format: { type: "OBJECT", properties: Object.fromEntries(FORMAT_PROPS.map((k) => [k, { type: "STRING" }])), required: FORMAT_PROPS },
  guide: { type: "OBJECT", properties: Object.fromEntries(GUIDE_PROPS.map((k) => [k, { type: "STRING" }])), required: GUIDE_PROPS },
  series: { type: "OBJECT", properties: { plans: { type: "ARRAY", items: GOOGLE_PLAN_SCHEMA } }, required: ["plans"] },
  qc: {
    type: "OBJECT",
    properties: { ok: { type: "BOOLEAN" }, issues: { type: "ARRAY", items: { type: "STRING" } } },
    required: ["ok", "issues"],
  },
};

export type SchemaName = "plan" | "series" | "qc" | "guide" | "format";

const RETRYABLE = new Set([400, 404, 422]);

function googleThinking(model: string, level: "low" | "default") {
  if (level !== "low") return undefined;
  if (/gemini-2\.5/.test(model)) return { thinkingBudget: 512 };
  if (/gemini-[3-9]/.test(model)) return { thinkingLevel: "low" };
  return undefined;
}

/**
 * Text call. `json` asks for the content-plan schema; `reasoning: "low"` keeps
 * thinking tokens down. Unsupported extras are dropped automatically on a 4xx.
 */
export async function chatText(opts: {
  provider: Provider;
  model: string;
  system: string;
  user: string;
  images: string[];
  json?: boolean;
  schema?: SchemaName;
  reasoning?: "low" | "default";
  maxTokens?: number;
  tag?: UsageTag;
}): Promise<{ text: string; cost: number }> {
  const { provider: p, model } = opts;
  const reasoning = opts.reasoning ?? "low";
  const schema: SchemaName | undefined = opts.schema ?? (opts.json ? "plan" : undefined);

  if (p.type === "google") {
    const base = {
      systemInstruction: { parts: [{ text: opts.system }] },
      contents: [{ role: "user", parts: [{ text: opts.user }, ...opts.images.map((u) => ({ inlineData: splitDataUrl(u) }))] }],
    };
    const gen: Record<string, unknown> = { temperature: 0.7 };
    if (schema) gen.responseMimeType = "application/json";
    const extras: Record<string, unknown> = { ...gen };
    if (schema) extras.responseSchema = GOOGLE_SCHEMAS[schema];
    const thinking = googleThinking(model, reasoning);
    if (thinking) extras.thinkingConfig = thinking;
    if (opts.maxTokens) extras.maxOutputTokens = opts.maxTokens;
    const call = (generationConfig: Record<string, unknown>) =>
      fetch(`${p.baseUrl}/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": p.apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ ...base, generationConfig }),
        signal: AbortSignal.timeout(TEXT_TIMEOUT),
      });
    let res = await call(extras);
    if (!res.ok && RETRYABLE.has(res.status)) res = await call(gen);
    if (!res.ok) throw new Error("Metin modeli hatası " + (await readError(res)));
    const j = await res.json();
    const text = (j.candidates?.[0]?.content?.parts ?? [])
      .filter((x: { thought?: boolean }) => !x.thought)
      .map((x: { text?: string }) => x.text ?? "")
      .join("");
    logUsage(opts.tag, { provider: p.name, model, usage: googleUsage(j), cost: 0 });
    return { text, cost: 0 };
  }

  const base: Record<string, unknown> = {
    model,
    temperature: 0.7,
    messages: [
      { role: "system", content: opts.system },
      {
        role: "user",
        content: opts.images.length
          ? [{ type: "text", text: opts.user }, ...opts.images.map((u) => ({ type: "image_url", image_url: { url: u } }))]
          : opts.user,
      },
    ],
  };
  if (p.type === "openrouter") base.usage = { include: true };
  const full: Record<string, unknown> = { ...base };
  if (schema) full.response_format = OA_SCHEMAS[schema];
  if (reasoning === "low" && p.type === "openrouter") full.reasoning = { effort: "low" };
  if (opts.maxTokens && reasoning === "low") full.max_tokens = opts.maxTokens;
  const call = (body: Record<string, unknown>) =>
    fetch(`${p.baseUrl}/chat/completions`, {
      method: "POST",
      headers: oaHeaders(p),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TEXT_TIMEOUT),
    });
  let res = await call(full);
  if (!res.ok && RETRYABLE.has(res.status)) res = await call(base);
  if (!res.ok) throw new Error("Metin modeli hatası " + (await readError(res)));
  const j = await res.json();
  if (j.error) throw new Error("Metin modeli hatası: " + (j.error.message ?? JSON.stringify(j.error)));
  const cost = Number(j.usage?.cost ?? 0) || 0;
  logUsage(opts.tag, { provider: p.name, model, usage: oaUsage(j), cost });
  return { text: messageText(j.choices?.[0]?.message?.content), cost };
}

// ---------- image ----------

async function imageFromUrl(url: string): Promise<Buffer> {
  if (url.startsWith("data:")) return dataUrlToBuffer(url);
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error("Üretilen görsel indirilemedi.");
  return Buffer.from(await res.arrayBuffer());
}

export async function generateImage(opts: {
  provider: Provider;
  model: string;
  prompt: string;
  images: string[];
  aspect: string;
  imageSize?: "1K" | "2K";
  tag?: UsageTag;
}): Promise<{ image: Buffer; cost: number }> {
  const { provider: p, model } = opts;
  const big = opts.imageSize === "2K";
  if (p.type === "google") {
    const call = (withSize: boolean) =>
      fetch(`${p.baseUrl}/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": p.apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: opts.prompt }, ...opts.images.map((u) => ({ inlineData: splitDataUrl(u) }))] }],
          generationConfig: {
            responseModalities: ["TEXT", "IMAGE"],
            imageConfig: withSize ? { aspectRatio: opts.aspect, imageSize: "2K" } : { aspectRatio: opts.aspect },
          },
        }),
        signal: AbortSignal.timeout(IMAGE_TIMEOUT),
      });
    let res = await call(big);
    if (!res.ok && big && RETRYABLE.has(res.status)) res = await call(false);
    if (!res.ok) throw new Error("Görsel modeli hatası " + (await readError(res)));
    const j = await res.json();
    const parts = j.candidates?.[0]?.content?.parts ?? [];
    const imgPart = parts.find((x: { inlineData?: { data?: string }; thought?: boolean }) => x.inlineData?.data && !x.thought);
    if (!imgPart) {
      const txt = parts.map((x: { text?: string }) => x.text ?? "").join(" ").trim();
      throw new Error("Model görsel döndürmedi." + (txt ? ` Model yanıtı: ${txt.slice(0, 300)}` : ""));
    }
    logUsage(opts.tag, { provider: p.name, model, usage: googleUsage(j), cost: 0 });
    return { image: Buffer.from(imgPart.inlineData.data, "base64"), cost: 0 };
  }

  // Image-only models (e.g. Flux) need modalities ["image"]; Gemini-like need ["image","text"].
  let modalities = ["image", "text"];
  try {
    const info = (await listModels(p)).find((m) => m.id === model);
    if (info?.outputs && !info.outputs.includes("text")) modalities = ["image"];
  } catch {}

  const body = (withSize: boolean): Record<string, unknown> => {
    const b: Record<string, unknown> = {
      model,
      modalities,
      image_config: withSize ? { aspect_ratio: opts.aspect, image_size: "2K" } : { aspect_ratio: opts.aspect },
      messages: [
        {
          role: "user",
          content: [{ type: "text", text: opts.prompt }, ...opts.images.map((u) => ({ type: "image_url", image_url: { url: u } }))],
        },
      ],
    };
    if (p.type === "openrouter") b.usage = { include: true };
    return b;
  };
  const call = (withSize: boolean) =>
    fetch(`${p.baseUrl}/chat/completions`, {
      method: "POST",
      headers: oaHeaders(p),
      body: JSON.stringify(body(withSize)),
      signal: AbortSignal.timeout(IMAGE_TIMEOUT),
    });
  let res = await call(big);
  if (!res.ok && big && RETRYABLE.has(res.status)) res = await call(false);
  if (!res.ok) throw new Error("Görsel modeli hatası " + (await readError(res)));
  const j = await res.json();
  if (j.error) throw new Error("Görsel modeli hatası: " + (j.error.message ?? JSON.stringify(j.error)));
  const msg = j.choices?.[0]?.message ?? {};
  let url: string | undefined = msg.images?.[0]?.image_url?.url;
  if (!url && Array.isArray(msg.content)) {
    url = msg.content.find((c: { type?: string }) => c.type === "image_url")?.image_url?.url;
  }
  if (!url) {
    const txt = messageText(msg.content).trim();
    throw new Error("Model görsel döndürmedi." + (txt ? ` Model yanıtı: ${txt.slice(0, 300)}` : ""));
  }
  const cost = Number(j.usage?.cost ?? 0) || 0;
  logUsage(opts.tag, { provider: p.name, model, usage: oaUsage(j), cost });
  return { image: await imageFromUrl(url), cost };
}
