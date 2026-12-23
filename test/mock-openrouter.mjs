// Minimal OpenRouter imitation for local end-to-end tests.
import http from "http";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const sharp = require("../node_modules/sharp");

const log = [];
const RATIOS = { "3:4": [900, 1200], "4:5": [960, 1200], "1:1": [1024, 1024], "9:16": [720, 1280] };

async function fakeImage(aspect, label) {
  const [w, h] = RATIOS[aspect] || [1024, 1024];
  const svg = `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3e7d9"/><stop offset="1" stop-color="#c9a37c"/></linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    <circle cx="${w / 2}" cy="${h * 0.55}" r="${w * 0.28}" fill="#7a4b2a" opacity="0.85"/>
    <text x="50%" y="${h * 0.18}" text-anchor="middle" font-family="DejaVu Sans" font-size="${w * 0.07}" font-weight="700" fill="#2b1a0f">${label}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

const server = http.createServer(async (req, res) => {
  let body = "";
  for await (const c of req) body += c;
  const send = (code, obj) => {
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(obj));
  };
  // --- fake e-commerce pages for the product import test ---
  if (req.url.startsWith("/shop/")) {
    if (req.url === "/shop/blocked") { res.writeHead(403); return res.end("no"); }
    if (req.url === "/shop/img.jpg" || req.url === "/shop/img2.jpg") {
      const png = await fakeImage("1:1", "");
      res.writeHead(200, { "Content-Type": "image/png" });
      return res.end(png);
    }
    if (req.url === "/shop/redirect") { res.writeHead(302, { Location: "/shop/urun" }); return res.end(); }
    if (req.url === "/shop/urun") {
      const ld = { "@context": "https://schema.org", "@graph": [{ "@type": "WebPage" }, { "@type": "Product", name: "Keten Kumaş &amp; Bej", description: "<p>%100 keten, 280 cm en.</p>", image: ["/shop/img.jpg", { "@type": "ImageObject", url: "http://localhost:4010/shop/img2.jpg" }], offers: { "@type": "Offer", price: "249.90", priceCurrency: "TRY" } }] };
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(`<html><head><title>Ürün</title><script type="application/ld+json">${JSON.stringify(ld)}</script></head><body></body></html>`);
    }
    if (req.url === "/shop/og") {
      const html = `<html><head><meta charset="windows-1254"><meta property="og:title" content="Pamuklu Gömlek – Şık"><meta property="og:image" content="/shop/img.jpg"><meta property="product:price:amount" content="1299"><meta property="product:price:currency" content="TRY"></head></html>`;
      res.writeHead(200, { "Content-Type": "text/html" });
      const fs = await import("fs");
      return res.end(fs.existsSync("/tmp/og1254.html") ? fs.readFileSync("/tmp/og1254.html") : html);
    }
  }
  if (req.url.startsWith("/v1beta")) {
    if (req.headers["x-goog-api-key"] !== "g-key") return send(403, { error: { message: "API key not valid" } });
    if (req.method === "GET") return send(200, { models: [
      { name: "models/gemini-2.5-flash", displayName: "Gemini 2.5 Flash", supportedGenerationMethods: ["generateContent"] },
      { name: "models/gemini-3-pro-image-preview", displayName: "Nano Banana Pro", supportedGenerationMethods: ["generateContent"] },
      { name: "models/embedding-001", displayName: "Embedding", supportedGenerationMethods: ["embedContent"] } ] });
    const j = JSON.parse(body);
    const parts = j.contents[0].parts;
    log.push({ google: true, url: req.url, gen: j.generationConfig, images: parts.filter((p) => p.inlineData).length, text: parts.filter((p) => p.text).map((p) => p.text).join("\n") });
    if (j.generationConfig?.responseModalities?.includes("IMAGE")) {
      const png = await fakeImage(j.generationConfig.imageConfig?.aspectRatio, "Google");
      return send(200, { usageMetadata: { promptTokenCount: 1500, candidatesTokenCount: 1290 }, candidates: [{ content: { parts: [{ text: "ok" }, { inlineData: { mimeType: "image/png", data: png.toString("base64") } }] } }] });
    }
    return send(200, { candidates: [{ content: { parts: [{ text: JSON.stringify({ headline: "Bilgi Köşesi", subtext: "", cta: "", image_prompt: "Clean infographic", caption: "Keten nasıl yıkanır?", hashtags: ["#keten","#kumaş","#bakım","#ipucu","#tekstil"] }) }] } }] });
  }
  if (req.headers.authorization !== "Bearer sk-test-123") return send(401, { error: { message: "No auth credentials found" } });
  if (req.method === "GET" && req.url === "/api/v1/key") return send(200, { data: { usage: 1.2345, limit_remaining: 18.5 } });
  if (req.method === "GET" && req.url === "/api/v1/models")
    return send(200, {
      data: [
        { id: "google/gemini-2.5-flash", name: "Google: Gemini 2.5 Flash", architecture: { input_modalities: ["text", "image"], output_modalities: ["text"] }, pricing: { prompt: "0.0000003", completion: "0.0000025" } },
        { id: "google/gemini-3-pro-image-preview", name: "Google: Nano Banana Pro", architecture: { input_modalities: ["text", "image"], output_modalities: ["image", "text"] }, pricing: { prompt: "0.000002", completion: "0.000012" } },
        { id: "text/only-no-vision", name: "Text Only", architecture: { input_modalities: ["text"], output_modalities: ["text"] } },
      ],
    });
  if (req.method === "POST" && req.url === "/api/v1/chat/completions") {
    const j = JSON.parse(body);
    const imgs = j.messages.flatMap((m) => (Array.isArray(m.content) ? m.content : [])).filter((c) => c.type === "image_url").length;
    const text = j.messages.map((m) => (typeof m.content === "string" ? m.content : m.content.filter((c) => c.type === "text").map((c) => c.text).join("\n"))).join("\n---\n");
    log.push({ model: j.model, modalities: j.modalities, image_config: j.image_config, images: imgs, text, response_format: !!j.response_format, reasoning: j.reasoning, max_tokens: j.max_tokens });
    if (process.env.MOCK_REJECT_SCHEMA && j.response_format) return send(400, { error: { message: "response_format not supported" } });
    if (j.modalities?.includes("image")) {
      const png = await fakeImage(j.image_config?.aspect_ratio, text.includes("Do NOT render any text") ? "" : "Yeni Sezon Kumaşlar");
      return send(200, {
        choices: [{ message: { role: "assistant", content: "", images: [{ type: "image_url", image_url: { url: "data:image/png;base64," + png.toString("base64") } }] } }],
        usage: { cost: 0.134, prompt_tokens: 54500, completion_tokens: 12360 },
      });
    }
    const sys = j.messages[0].content;
    if (typeof sys === "string" && sys.includes("tarif eden")) {
      return send(200, { choices: [{ message: { content: "Bej renkli keten kumaş topu; mat, doğal dokulu ve ince dokumalı yüzey." } }], usage: { cost: 0.0004, prompt_tokens: 1060, completion_tokens: 336 } });
    }
    if (typeof sys === "string" && sys.includes("FORMATI olarak")) {
      return send(200, { choices: [{ message: { content: JSON.stringify({ name: "İndirim kartı", content_type: "kampanya", composition: "studio", text_position: "ust", full_design: "1", panel_side: "sol", summary_tr: "Ürün ortada büyük, açık bej düz fon ve yumuşak gölge. Üstte 3-4 kelimelik BÜYÜK HARF başlık, altında tek satır fayda, altta yuvarlak köşeli CTA düğmesi. Sol üstte kırmızı indirim rozeti. Sade ve premium.", summary_en: "Product centered and large on a plain light beige backdrop with a soft shadow; generous empty space in the top third; premium minimal look." }) } }], usage: { cost: 0.0019, prompt_tokens: 1500, completion_tokens: 260 } });
    }
    if (typeof sys === "string" && sys.includes("A/B testi")) {
      const tpl = text.includes('"items"');
      const v = (h, s2, c, a) => ({ headline: h, subtext: s2, cta: c, angle: a, ...(tpl ? { items: ["Metre ile satış", "Numune gönderimi", "Hızlı kargo"] } : {}) });
      return send(200, { choices: [{ message: { content: JSON.stringify({ variants: [v("Dokusuna Dokunun", "Doğal keten, zamansız renk", "Numune İste", "merak"), v("Bu Sezon Keten", "Sınırlı stok, hemen seç", "Hemen Yaz", "aciliyet"), v("Kaliteyi Hissedin", "20 yıllık tekstil deneyimi", "İncele", "güven")] }) } }], usage: { cost: 0.0011, prompt_tokens: 900, completion_tokens: 220 } });
    }
    if (typeof sys === "string" && sys.includes("modelist")) {
      return send(200, { choices: [{ message: { content: "Yüksek bel, midi boy, pileli A kesim etek; düz bel bandı." } }], usage: { cost: 0.0004, prompt_tokens: 900, completion_tokens: 30 } });
    }
    if (typeof sys === "string" && sys.includes("içerik türü rehberi")) {
      return send(200, { choices: [{ message: { content: JSON.stringify({ guide_tr: "Ürün ortada ve büyük; açık bej düz fon, yumuşak gölge. Üstte 3-4 kelimelik iddialı başlık, altında tek satır fayda. Sol üstte kırmızı indirim rozeti. Sade, premium, bol boşluk.", guide_en: "Product centered and large on a plain light beige backdrop with soft shadow; generous empty space at the top; clean premium look.", text_position: "ust", composition: "studio" }) } }], usage: { cost: 0.0021, prompt_tokens: 4200, completion_tokens: 410 } });
    }
    if (typeof sys === "string" && sys.includes("kalite kontrol")) {
      const bad = text.includes("birebir aynı");
      // Strict-format layout check: fail the first time (when the note asks for it) to exercise the auto retry.
      if (text.includes("format örneği") && globalThis.__layoutFail !== true && !text.includes('"YAZI:"')) {
        globalThis.__layoutFail = true;
        return send(200, { choices: [{ message: { content: JSON.stringify({ ok: false, issues: ["DÜZEN: ürün örnekte ortada, burada sağ alt köşede"] }) } }], usage: { cost: 0.0007, prompt_tokens: 1300, completion_tokens: 60 } });
      }
      if (text.includes('"YAZI:"') && globalThis.__textFail !== true) {
        globalThis.__textFail = true;
        return send(200, { choices: [{ message: { content: JSON.stringify({ ok: false, issues: ["YAZI: “Kilogram” yerine “Kilgoram” yazılmış"] }) } }], usage: { cost: 0.0007, prompt_tokens: 1300, completion_tokens: 60 } });
      }
      if (text.includes('"YAZI:"')) return send(200, { choices: [{ message: { content: JSON.stringify({ ok: true, issues: [] }) } }], usage: { cost: 0.0007, prompt_tokens: 1180, completion_tokens: 40 } });
      return send(200, { choices: [{ message: { content: JSON.stringify(bad ? { ok: false, issues: ["Başlıkta bozuk harfler var"] } : { ok: true, issues: [] }) } }], usage: { cost: 0.0007, prompt_tokens: 1180, completion_tokens: 363 } });
    }
    if (typeof sys === "string" && sys.includes("sanat yönetmeni")) {
      return send(200, { choices: [{ message: { content: "Sıcak bej ve lacivert tonlar, yumuşak gün ışığı, sade arka plan, bol negatif alan; sakin ve premium bir atmosfer." } }], usage: { cost: 0.0009, prompt_tokens: 1260, completion_tokens: 381 } });
    }
    const m = text.match(/(\d+) FARKLI gönderi planı/);
    if (m) {
      const n = Number(m[1]);
      const plans = Array.from({ length: n }, (_, i) => ({ headline: `Seri Başlık ${i + 1}`, subtext: "Doğal keten dokusu", cta: "İncele", image_prompt: `Scene ${i + 1} for linen fabric`, caption: `Seri gönderi ${i + 1} açıklaması.`, hashtags: ["#keten","#kumaş","#tekstil","#seri","#e2e"] }));
      return send(200, { choices: [{ message: { content: JSON.stringify({ plans }) } }], usage: { cost: 0.006, prompt_tokens: 3300, completion_tokens: 840 } });
    }
    const fixing = text.includes("DÜZELTİLMESİ GEREKENLER");
    if (text.includes("GÖREV: Görsel hazır")) {
      return send(200, { choices: [{ message: { content: JSON.stringify({ headline: "x", subtext: "", cta: "", image_prompt: "same", caption: "Yenilenmiş kısa açıklama ✨", hashtags: ["#a1","#a2","#a3","#a4","#a5"] }) } }], usage: { cost: 0.001, prompt_tokens: 1300, completion_tokens: 390 } });
    }
    const plan = {
      headline: "Yeni Sezon Kumaşlar",
      subtext: "Doğal dokular, zamansız renkler",
      cta: "Hemen İncele",
      image_prompt: "Premium flat lay of fabric rolls on warm beige background, soft daylight, headline at top in elegant serif.",
      caption: fixing ? "Yeni sezon kumaşlarımız raflarda! 🧵\n\nDoğal dokular ve zamansız renklerle koleksiyonunuzu yenileyin." : "Yeni sezon kumaşlarımız raflarda, ucuz değil kaliteli! 🧵 #kumaş",
      hashtags: ["#kumaş", "#kumas toptan", "kumaşçı", "#tekstil", "#yenisezon", "#fazla"],
      ...(text.includes("TAM TASARIM") || text.includes("YAZI PANELİ") ? { items: ["Metre ile", "Kilogram ile", "1–2 metre numune gönderimi", "Türkiye'nin her yerine gönderim"] } : {}),
    };
    return send(200, { choices: [{ message: { role: "assistant", content: "```json\n" + JSON.stringify(plan) + "\n```" } }], usage: { cost: 0.0021, prompt_tokens: 1740, completion_tokens: 489 } });
  }
  if (req.url === "/__log") return send(200, log);
  send(404, { error: { message: "not found " + req.url } });
});
server.listen(4010, () => console.log("mock on 4010"));
