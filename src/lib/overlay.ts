import sharp, { type OverlayOptions } from "sharp";
import { aspectInfo, LogoPosition } from "./content";
import { fontPath, fontSet } from "./fonts";

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function hexToRgb(hex: string) {
  const m = (hex || "").replace("#", "").match(/^([0-9a-f]{6})$/i);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function luminance(hex: string) {
  const c = hexToRgb(hex);
  if (!c) return 0;
  return (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255;
}

function textColorFor(hex: string) {
  return luminance(hex) > 0.6 ? "#111111" : "#ffffff";
}

export function contactItems(b: { phone: string; instagram: string; website: string; email: string }): string[] {
  const items: string[] = [];
  if (b.phone.trim()) items.push(b.phone.trim());
  if (b.instagram.trim())
    items.push("@" + b.instagram.trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/$/, ""));
  if (b.website.trim()) items.push(b.website.trim().replace(/^https?:\/\//, "").replace(/\/$/, ""));
  else if (b.email.trim()) items.push(b.email.trim());
  return items;
}

/**
 * Fit the raw image to the target canvas.
 * If the target is clearly taller (e.g. 3:4 → 9:16) the whole image is kept and placed on a
 * blurred, enlarged copy of itself (no AI, nothing cropped); otherwise it is centre-cropped.
 */
export async function fitToCanvas(raw: Buffer, w: number, h: number): Promise<Buffer> {
  const m = await sharp(raw).metadata();
  const rawRatio = (m.width ?? w) / (m.height ?? h);
  const target = w / h;
  if (rawRatio / target > 1.08) {
    const bg = await sharp(raw).resize(w, h, { fit: "cover" }).blur(40).modulate({ brightness: 0.92 }).toBuffer();
    const fg = await sharp(raw).resize({ width: w, height: h, fit: "inside" }).toBuffer({ resolveWithObject: true });
    return sharp(bg)
      .composite([{ input: fg.data, top: Math.round((h - fg.info.height) / 2), left: Math.round((w - fg.info.width) / 2) }])
      .png()
      .toBuffer();
  }
  return sharp(raw).resize(w, h, { fit: "cover", position: "centre" }).png().toBuffer();
}

/** Render a line/paragraph of text that fits inside width x height (auto font size). */
async function renderText(text: string, family: string, file: string, color: string, width: number, height: number) {
  const r = await sharp({
    text: {
      text: `<span foreground="${color}">${esc(text)}</span>`,
      font: family,
      fontfile: fontPath(file),
      width: Math.max(10, Math.round(width)),
      height: Math.max(10, Math.round(height)),
      align: "centre",
      rgba: true,
      wrap: "word",
    },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { data: r.data, w: r.info.width, h: r.info.height };
}

export type Corner = "sol-ust" | "sag-ust" | "sol-alt" | "sag-alt";
export type ExtrasIn = { price?: string; discount?: string; ribbon?: string; frame?: boolean };

/** Decide which corner each badge goes to, avoiding the logo corner and the text zone. */
export function planCorners(opts: { logoCorner?: string | null; textPosition?: string | null; extras: ExtrasIn }) {
  const all: Corner[] = ["sol-ust", "sag-ust", "sol-alt", "sag-alt"];
  const logo = opts.logoCorner && (all as string[]).includes(opts.logoCorner) ? (opts.logoCorner as Corner) : null;
  const soft = new Set<Corner>(
    opts.textPosition === "ust" ? ["sol-ust", "sag-ust"] : opts.textPosition === "alt" ? ["sol-alt", "sag-alt"] : []
  );
  if (opts.logoCorner === "orta-ust") soft.add("sol-ust"), soft.add("sag-ust");
  const taken = new Set<Corner>();
  const pick = (pref: Corner[]): Corner => {
    const order = [
      ...pref.filter((c) => c !== logo && !soft.has(c) && !taken.has(c)),
      ...pref.filter((c) => c !== logo && !taken.has(c)),
      ...pref.filter((c) => !taken.has(c)),
    ];
    const c = order[0] ?? pref[0];
    taken.add(c);
    return c;
  };
  const out: { discount?: Corner; price?: Corner; ribbon?: Corner } = {};
  if (opts.extras.discount) out.discount = pick(["sol-ust", "sag-ust", "sol-alt", "sag-alt"]);
  if (opts.extras.price) out.price = pick(["sag-alt", "sol-alt", "sag-ust", "sol-ust"]);
  if (opts.extras.ribbon) out.ribbon = pick(["sag-ust", "sol-ust", "sag-alt", "sol-alt"]);
  return out;
}

const CORNER_EN: Record<Corner, string> = {
  "sol-ust": "top-left",
  "sag-ust": "top-right",
  "sol-alt": "bottom-left",
  "sag-alt": "bottom-right",
};
export function cornersEn(c: Corner[]) {
  return c.map((x) => CORNER_EN[x]).join(", ");
}

function place(corner: Corner, bw: number, bh: number, w: number, h: number, margin: number, barH: number) {
  const left = corner.startsWith("sol") ? margin : w - bw - margin;
  const top = corner.endsWith("ust") ? margin : h - barH - bh - margin;
  return { left: Math.round(left), top: Math.round(top) };
}

async function discountBadge(text: string, d: number, color: string, fonts: ReturnType<typeof fontSet>) {
  const txt = textColorFor(color);
  const big = await renderText(text, fonts.head.family, fonts.head.file, txt, d * 0.72, d * 0.34);
  const small = await renderText("İNDİRİM", fonts.body.family, fonts.body.file, txt, d * 0.6, d * 0.12);
  const svg = `<svg width="${d}" height="${d}" xmlns="http://www.w3.org/2000/svg"><circle cx="${d / 2}" cy="${d / 2}" r="${d / 2 - 1}" fill="${color}"/><circle cx="${d / 2}" cy="${d / 2}" r="${d / 2 - d * 0.06}" fill="none" stroke="${txt}" stroke-opacity="0.35" stroke-width="${Math.max(2, d * 0.012)}" stroke-dasharray="${d * 0.03} ${d * 0.025}"/></svg>`;
  const total = big.h + small.h + d * 0.01;
  const y0 = (d - total) / 2;
  return sharp(Buffer.from(svg))
    .composite([
      { input: big.data, top: Math.round(y0), left: Math.round((d - big.w) / 2) },
      { input: small.data, top: Math.round(y0 + big.h + d * 0.01), left: Math.round((d - small.w) / 2) },
    ])
    .png()
    .toBuffer();
}

async function priceTag(text: string, h: number, w: number, color: string, fonts: ReturnType<typeof fontSet>) {
  const t = await renderText(text, fonts.head.family, fonts.head.file, textColorFor(color), w * 0.5, h * 0.042);
  const padX = Math.round(h * 0.022);
  const padY = Math.round(h * 0.012);
  const bw = t.w + padX * 2;
  const bh = t.h + padY * 2;
  const svg = `<svg width="${bw}" height="${bh}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" rx="${Math.round(bh * 0.22)}" fill="${color}"/></svg>`;
  const buf = await sharp(Buffer.from(svg)).composite([{ input: t.data, top: padY, left: padX }]).png().toBuffer();
  return { data: buf, w: bw, h: bh };
}

/** Diagonal corner ribbon rendered into an s×s transparent tile. */
async function cornerRibbon(text: string, corner: Corner, s: number, color: string, fonts: ReturnType<typeof fontSet>) {
  const bandW = Math.round(s * 1.5);
  const bandH = Math.round(s * 0.17);
  // text must fit the band's inner edge inside the corner triangle
  const t = await renderText(text, fonts.head.family, fonts.head.file, textColorFor(color), s * 0.56, bandH * 0.52);
  const band = await sharp(Buffer.from(`<svg width="${bandW}" height="${bandH}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="${color}"/></svg>`))
    .composite([{ input: t.data, top: Math.round((bandH - t.h) / 2), left: Math.round((bandW - t.w) / 2) }])
    .png()
    .toBuffer();
  const angle = corner === "sag-ust" || corner === "sol-alt" ? 45 : -45;
  const rot = await sharp(band).rotate(angle, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer({ resolveWithObject: true });
  const k = 0.32;
  const cx = corner.startsWith("sag") ? s - s * k : s * k;
  const cy = corner.endsWith("ust") ? s * k : s - s * k;
  const pad = Math.max(rot.info.width, rot.info.height);
  const big = await sharp({ create: { width: s + pad * 2, height: s + pad * 2, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: rot.data, left: Math.round(pad + cx - rot.info.width / 2), top: Math.round(pad + cy - rot.info.height / 2) }])
    .png()
    .toBuffer();
  return sharp(big).extract({ left: pad, top: pad, width: s, height: s }).png().toBuffer();
}

export type OverlayText = {
  headline: string;
  subtext: string;
  cta: string;
  position: string; // ust | orta | alt
  fontId: string;
  accent?: string;
};

/** Fit the AI image to exact pixel size and optionally stamp text, logo and contact bar. */
export async function composeFinal(opts: {
  raw: Buffer;
  aspect: string;
  logo?: Buffer | null;
  logoPosition?: LogoPosition;
  contact?: string[];
  barColor?: string;
  fontId?: string;
  text?: OverlayText | null;
  extras?: ExtrasIn | null;
  colors?: string[];
}): Promise<Buffer> {
  const { w, h } = aspectInfo(opts.aspect);
  const base = await fitToCanvas(opts.raw, w, h);
  const layers: OverlayOptions[] = [];
  const fonts = fontSet(opts.text?.fontId ?? opts.fontId);

  // ---- contact bar ----
  let barH = 0;
  if (opts.contact && opts.contact.length) {
    barH = Math.round(h * 0.058);
    const color = hexToRgb(opts.barColor ?? "") ? opts.barColor! : "#111111";
    const t = await renderText(opts.contact.join("   •   "), fonts.body.family, fonts.body.file, textColorFor(color), w * 0.92, barH * 0.42);
    const svg = `<svg width="${w}" height="${barH}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="${color}" fill-opacity="0.94"/></svg>`;
    layers.push({ input: Buffer.from(svg), top: h - barH, left: 0 });
    layers.push({ input: t.data, top: h - barH + Math.round((barH - t.h) / 2), left: Math.round((w - t.w) / 2) });
  }

  // ---- logo ----
  const margin = Math.round(w * 0.045);
  let logoBox: { top: number; left: number; w: number; h: number } | null = null;
  const pos = opts.logoPosition ?? "sag-ust";
  if (opts.logo) {
    const logo = await sharp(opts.logo)
      .resize({ width: Math.round(w * 0.22), height: Math.round(h * 0.09), fit: "inside" })
      .png()
      .toBuffer({ resolveWithObject: true });
    const lw = logo.info.width;
    const lh = logo.info.height;
    let left = margin;
    let top = margin;
    if (pos === "sag-ust" || pos === "sag-alt") left = w - lw - margin;
    if (pos === "orta-ust") left = Math.round((w - lw) / 2);
    if (pos === "sol-alt" || pos === "sag-alt") top = h - barH - lh - margin;
    logoBox = { top, left, w: lw, h: lh };
  }

  // ---- text block ----
  const t = opts.text;
  if (t && (t.headline || t.subtext || t.cta)) {
    const zoneW = w * 0.86;
    const gap = Math.round(h * 0.018);
    const logoTop = !!logoBox && logoBox.top < h / 2;
    const logoBottom = !!logoBox && !logoTop;

    // decide text colour from the area the text will sit on
    const probeTop = t.position === "ust" ? 0 : t.position === "alt" ? Math.round(h * 0.6) : Math.round(h * 0.33);
    const probeH = Math.round(h * 0.34);
    const st = await sharp(base).extract({ left: 0, top: probeTop, width: w, height: Math.min(probeH, h - probeTop) }).stats();
    const lum = (0.299 * st.channels[0].mean + 0.587 * st.channels[1].mean + 0.114 * st.channels[2].mean) / 255;
    const darkText = lum > 0.58;
    const color = darkText ? "#141414" : "#ffffff";

    const parts: { data: Buffer; w: number; h: number; pill?: { color: string } }[] = [];
    if (t.headline) {
      const boxH = t.headline.length <= 12 ? h * 0.095 : h * 0.14;
      parts.push(await renderText(t.headline, fonts.head.family, fonts.head.file, color, zoneW, boxH));
    }
    if (t.subtext) parts.push(await renderText(t.subtext, fonts.body.family, fonts.body.file, color, zoneW * 0.92, h * 0.07));
    if (t.cta) {
      const pill = hexToRgb(t.accent ?? "") ? t.accent! : darkText ? "#141414" : "#ffffff";
      const r = await renderText(t.cta, fonts.head.family, fonts.head.file, textColorFor(pill), zoneW * 0.6, h * 0.032);
      parts.push({ ...r, pill: { color: pill } });
    }

    const pillPadX = Math.round(h * 0.03);
    const pillPadY = Math.round(h * 0.014);
    const heights = parts.map((p) => (p.pill ? p.h + pillPadY * 2 : p.h));
    const total = heights.reduce((a, b) => a + b, 0) + gap * (parts.length - 1);

    let y0: number;
    if (t.position === "ust") y0 = Math.round(h * 0.06) + (logoTop && logoBox ? logoBox.top + logoBox.h : 0);
    else if (t.position === "alt") y0 = Math.round(h - barH - h * 0.05 - total - (logoBottom && logoBox ? logoBox.h + margin : 0));
    else y0 = Math.round((h - total) / 2);
    y0 = Math.max(0, Math.min(y0, h - barH - total));

    // soft scrim behind the text for legibility
    const pad = Math.round(h * 0.07);
    // top/bottom scrims run to the image edge so there is no visible seam
    const sTop = t.position === "ust" ? 0 : Math.max(0, y0 - pad);
    const sBottom = t.position === "alt" ? h - barH : Math.min(h - barH, y0 + total + pad);
    const sH = Math.max(1, sBottom - sTop);
    const scrim = darkText ? "#ffffff" : "#000000";
    const maxOp = darkText ? 0.5 : 0.42;
    const stops =
      t.position === "ust"
        ? `<stop offset="0" stop-opacity="${maxOp}"/><stop offset="0.65" stop-opacity="${maxOp * 0.7}"/><stop offset="1" stop-opacity="0"/>`
        : t.position === "alt"
          ? `<stop offset="0" stop-opacity="0"/><stop offset="0.35" stop-opacity="${maxOp * 0.7}"/><stop offset="1" stop-opacity="${maxOp}"/>`
          : `<stop offset="0" stop-opacity="0"/><stop offset="0.5" stop-opacity="${maxOp}"/><stop offset="1" stop-opacity="0"/>`;
    const svg = `<svg width="${w}" height="${sH}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">${stops.replace(/<stop /g, `<stop stop-color="${scrim}" `)}</linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
    layers.push({ input: Buffer.from(svg), top: sTop, left: 0 });

    let y = y0;
    parts.forEach((p, i) => {
      if (p.pill) {
        const pw = p.w + pillPadX * 2;
        const ph = p.h + pillPadY * 2;
        const px = Math.round((w - pw) / 2);
        const pillSvg = `<svg width="${pw}" height="${ph}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" rx="${Math.round(ph / 2)}" fill="${p.pill.color}"/></svg>`;
        layers.push({ input: Buffer.from(pillSvg), top: y, left: px });
        layers.push({ input: p.data, top: y + pillPadY, left: px + pillPadX });
      } else {
        layers.push({ input: p.data, top: y, left: Math.round((w - p.w) / 2) });
      }
      y += heights[i] + gap;
    });
  }

  // ---- system graphic elements (frame, badges) ----
  const ex = opts.extras;
  if (ex && (ex.frame || ex.discount || ex.price || ex.ribbon)) {
    const c0 = hexToRgb(opts.colors?.[0] ?? "") ? opts.colors![0] : "#111111";
    // badge colour: 3rd brand colour if set, otherwise a strong red for attention
    const c1 = hexToRgb(opts.colors?.[2] ?? "") ? opts.colors![2] : "#D7263D";
    if (ex.frame) {
      const m = Math.round(w * 0.025);
      const sw = Math.max(3, Math.round(w * 0.006));
      const fh = h - barH - m * 2;
      const svg = `<svg width="${w}" height="${h - barH}" xmlns="http://www.w3.org/2000/svg"><rect x="${m}" y="${m}" width="${w - m * 2}" height="${fh}" rx="${Math.round(w * 0.012)}" fill="none" stroke="${c0}" stroke-opacity="0.9" stroke-width="${sw}"/></svg>`;
      layers.push({ input: Buffer.from(svg), top: 0, left: 0 });
    }
    const corners = planCorners({ logoCorner: opts.logo ? pos : null, textPosition: t && (t.headline || t.subtext || t.cta) ? t.position : null, extras: ex });
    const m = Math.round(w * 0.045);
    if (ex.discount && corners.discount) {
      const d = Math.round(w * 0.2);
      const buf = await discountBadge(ex.discount, d, c1, fonts);
      layers.push({ input: buf, ...place(corners.discount, d, d, w, h, m, barH) });
    }
    if (ex.price && corners.price) {
      const tag = await priceTag(ex.price, h, w, c0, fonts);
      layers.push({ input: tag.data, ...place(corners.price, tag.w, tag.h, w, h, m, barH) });
    }
    if (ex.ribbon && corners.ribbon) {
      const sz = Math.round(w * 0.32);
      const buf = await cornerRibbon(ex.ribbon, corners.ribbon, sz, c1, fonts);
      layers.push({ input: buf, ...place(corners.ribbon, sz, sz, w, h, 0, barH) });
    }
  }

  if (opts.logo && logoBox) {
    const logo = await sharp(opts.logo).resize(logoBox.w, logoBox.h, { fit: "fill" }).png().toBuffer();
    layers.push({ input: logo, top: logoBox.top, left: logoBox.left });
  }

  if (!layers.length) return base;
  return sharp(base).composite(layers).png().toBuffer();
}
