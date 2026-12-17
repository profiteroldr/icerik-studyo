import sharp, { type OverlayOptions } from "sharp";
import { aspectInfo, LogoPosition } from "./content";

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function hexToRgb(hex: string) {
  const m = hex.replace("#", "").match(/^([0-9a-f]{6})$/i);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function textColorFor(hex: string) {
  const c = hexToRgb(hex);
  if (!c) return "#ffffff";
  const lum = (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255;
  return lum > 0.6 ? "#111111" : "#ffffff";
}

export function contactItems(b: { phone: string; instagram: string; website: string; email: string }): string[] {
  const items: string[] = [];
  if (b.phone.trim()) items.push(b.phone.trim());
  if (b.instagram.trim()) items.push("@" + b.instagram.trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/$/, ""));
  if (b.website.trim()) items.push(b.website.trim().replace(/^https?:\/\//, "").replace(/\/$/, ""));
  else if (b.email.trim()) items.push(b.email.trim());
  return items;
}

/** Fit the AI image to exact pixel size and optionally stamp logo / contact bar. */
export async function composeFinal(opts: {
  raw: Buffer;
  aspect: string;
  logo?: Buffer | null;
  logoPosition?: LogoPosition;
  contact?: string[];
  barColor?: string;
}): Promise<Buffer> {
  const { w, h } = aspectInfo(opts.aspect);
  const base = await sharp(opts.raw).resize(w, h, { fit: "cover", position: "centre" }).png().toBuffer();
  const layers: OverlayOptions[] = [];

  let barH = 0;
  if (opts.contact && opts.contact.length) {
    barH = Math.round(h * 0.058);
    const color = hexToRgb(opts.barColor ?? "") ? opts.barColor! : "#111111";
    const txtColor = textColorFor(color);
    const text = opts.contact.join("   •   ");
    let fontSize = Math.round(barH * 0.38);
    const est = text.length * fontSize * 0.56;
    if (est > w * 0.92) fontSize = Math.floor((w * 0.92) / (text.length * 0.56));
    const svg = `<svg width="${w}" height="${barH}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="${color}" fill-opacity="0.94"/>
      <text x="50%" y="50%" dominant-baseline="central" text-anchor="middle"
        font-family="DejaVu Sans, Noto Sans, Liberation Sans, Arial, sans-serif" font-weight="600"
        font-size="${fontSize}" fill="${txtColor}">${esc(text)}</text>
    </svg>`;
    layers.push({ input: Buffer.from(svg), top: h - barH, left: 0 });
  }

  if (opts.logo) {
    const margin = Math.round(w * 0.045);
    const logo = await sharp(opts.logo)
      .resize({ width: Math.round(w * 0.22), height: Math.round(h * 0.09), fit: "inside", withoutEnlargement: false })
      .png()
      .toBuffer({ resolveWithObject: true });
    const lw = logo.info.width;
    const lh = logo.info.height;
    const pos = opts.logoPosition ?? "sag-ust";
    let left = margin;
    let top = margin;
    if (pos === "sag-ust" || pos === "sag-alt") left = w - lw - margin;
    if (pos === "orta-ust") left = Math.round((w - lw) / 2);
    if (pos === "sol-alt" || pos === "sag-alt") top = h - barH - lh - margin;
    layers.push({ input: logo.data, top, left });
  }

  if (!layers.length) return base;
  return sharp(base).composite(layers).png().toBuffer();
}
