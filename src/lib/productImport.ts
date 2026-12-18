import dns from "dns/promises";
import net from "net";

/** Reject private / loopback / link-local targets (protects the server and its network). */
function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
    );
  }
  const x = ip.toLowerCase();
  if (x === "::1" || x === "::") return true;
  if (x.startsWith("fc") || x.startsWith("fd") || x.startsWith("fe80")) return true;
  if (x.startsWith("::ffff:")) return isPrivateIp(x.slice(7));
  return false;
}

async function assertPublicUrl(raw: string): Promise<URL> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error("Geçersiz bağlantı.");
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("Yalnızca http(s) bağlantıları desteklenir.");
  if (process.env.IMPORT_ALLOW_PRIVATE === "1") return u;
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const addrs = net.isIP(host) ? [host] : (await dns.lookup(host, { all: true })).map((a) => a.address);
  if (!addrs.length || addrs.some(isPrivateIp)) throw new Error("Bu adrese erişilemez (yerel/özel ağ adresi).");
  return u;
}

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

/** fetch with manual redirects so every hop is checked. */
export async function safeFetch(raw: string, opts: { accept: string; maxBytes: number; timeoutMs?: number }) {
  let url = await assertPublicUrl(raw);
  for (let hop = 0; hop < 4; hop++) {
    const res = await fetch(url, {
      redirect: "manual",
      headers: { "User-Agent": UA, Accept: opts.accept, "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.8" },
      signal: AbortSignal.timeout(opts.timeoutMs ?? 15000),
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = await assertPublicUrl(new URL(res.headers.get("location")!, url).toString());
      continue;
    }
    if (res.status === 403 || res.status === 429 || res.status === 503)
      throw new Error(`Site otomatik okumaya izin vermedi (${res.status}). Bilgileri elle girip görseli yükleyebilirsin.`);
    if (!res.ok) throw new Error(`Sayfa açılamadı (${res.status}).`);
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > opts.maxBytes) throw new Error("Dosya çok büyük.");
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > opts.maxBytes) {
          await reader.cancel();
          throw new Error("Dosya çok büyük.");
        }
        chunks.push(value);
      }
    }
    return { url, res, body: Buffer.concat(chunks) };
  }
  throw new Error("Çok fazla yönlendirme.");
}

function decodeEntities(s: string) {
  return s
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function decodeHtml(buf: Buffer, contentType: string | null): string {
  let charset = /charset=([\w-]+)/i.exec(contentType ?? "")?.[1];
  if (!charset) {
    const head = buf.subarray(0, 4096).toString("latin1");
    charset = /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1];
  }
  try {
    return new TextDecoder((charset || "utf-8").toLowerCase()).decode(buf);
  } catch {
    return buf.toString("utf8");
  }
}

function metaContent(html: string, keys: string[]): string[] {
  const out: string[] = [];
  const re = /<meta\s+[^>]*>/gi;
  for (const tag of html.match(re) ?? []) {
    const key = /(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    if (!key || !keys.includes(key)) continue;
    const c = /content\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1];
    if (c) out.push(decodeEntities(c.trim()));
  }
  return out;
}

type Json = unknown;

function findProducts(node: Json, out: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(node)) node.forEach((n) => findProducts(n, out));
  else if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    const t = o["@type"];
    const types = Array.isArray(t) ? t.map(String) : [String(t ?? "")];
    if (types.some((x) => /^(Product|ProductGroup|IndividualProduct)$/i.test(x))) out.push(o);
    for (const k of ["@graph", "mainEntity", "itemListElement", "hasVariant"]) if (o[k]) findProducts(o[k], out);
  }
  return out;
}

function imgList(v: unknown): string[] {
  if (!v) return [];
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(imgList);
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    return imgList(o.url ?? o.contentUrl ?? o["@id"]);
  }
  return [];
}

function formatPrice(amount: string, currency: string) {
  const n = Number(String(amount).replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return "";
  const cur = currency.toUpperCase();
  const num = n.toLocaleString("tr-TR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  if (cur === "TRY" || cur === "TL" || !cur) return `${num} TL`;
  if (cur === "USD") return `$${num}`;
  if (cur === "EUR") return `€${num}`;
  return `${num} ${cur}`;
}

export type ImportedProduct = { url: string; name: string; price: string; description: string; images: string[]; source: string };

/** Read product name, price, description and images from a product page (JSON-LD → Open Graph → page). */
export async function readProductPage(raw: string): Promise<ImportedProduct> {
  const { url, res, body } = await safeFetch(raw, { accept: "text/html,application/xhtml+xml", maxBytes: 6 * 1024 * 1024 });
  const ct = res.headers.get("content-type") ?? "";
  if (!/html|xml/i.test(ct) && ct) throw new Error("Bağlantı bir ürün sayfası değil.");
  const html = decodeHtml(body, ct);
  let name = "";
  let price = "";
  let description = "";
  const images: string[] = [];
  let source = "";

  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1].trim());
      const p = findProducts(data)[0];
      if (!p) continue;
      source = "schema.org";
      name ||= decodeEntities(String(p.name ?? "")).trim();
      description ||= decodeEntities(String(p.description ?? "")).replace(/<[^>]+>/g, " ").trim();
      images.push(...imgList(p.image));
      const offers = Array.isArray(p.offers) ? p.offers[0] : p.offers;
      if (offers && typeof offers === "object") {
        const o = offers as Record<string, unknown>;
        const amount = String(o.price ?? o.lowPrice ?? (o.priceSpecification as Record<string, unknown> | undefined)?.price ?? "");
        price ||= formatPrice(amount, String(o.priceCurrency ?? "TRY"));
      }
      if (name) break;
    } catch {}
  }

  name ||= metaContent(html, ["og:title", "twitter:title"])[0] ?? "";
  description ||= metaContent(html, ["og:description", "description", "twitter:description"])[0] ?? "";
  images.push(...metaContent(html, ["og:image", "og:image:secure_url", "twitter:image", "image"]));
  if (!price) {
    const amount = metaContent(html, ["product:price:amount", "og:price:amount", "price"])[0];
    const cur = metaContent(html, ["product:price:currency", "og:price:currency", "pricecurrency"])[0] ?? "TRY";
    if (amount) price = formatPrice(amount, cur);
  }
  if (!name) name = decodeEntities(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "").trim();
  if (!source && (name || images.length)) source = "Open Graph";

  const abs = [...new Set(images.map((i) => {
    try {
      return new URL(i.trim(), url).toString();
    } catch {
      return "";
    }
  }).filter((x) => /^https?:/.test(x)))].slice(0, 10);

  if (!name && !abs.length) throw new Error("Sayfada ürün bilgisi bulunamadı. Bilgileri elle girebilirsin.");
  return {
    url: url.toString(),
    name: name.slice(0, 200),
    price,
    description: description.replace(/\s+/g, " ").slice(0, 500),
    images: abs,
    source: source || "sayfa",
  };
}

export async function downloadImage(raw: string): Promise<Buffer> {
  const { res, body } = await safeFetch(raw, { accept: "image/*", maxBytes: 20 * 1024 * 1024, timeoutMs: 20000 });
  const ct = res.headers.get("content-type") ?? "";
  if (ct && !/^image\//i.test(ct)) throw new Error("Bağlantı bir görsel değil.");
  return body;
}
