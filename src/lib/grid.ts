import AdmZip from "adm-zip";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import sharp from "sharp";
import { OUTPUT_DIR } from "./paths";

/**
 * 3'lü grid (v18, no AI): one wide design 3240×1350 (12:5) → three 1080×1350 (4:5) posts.
 * Files live in outputs/grids/<id>/ : full.jpg, 1.jpg, 2.jpg, 3.jpg, meta.json
 */
export const GRID = { w: 3240, h: 1350, tileW: 1080, tileH: 1350, count: 3 } as const;
export const GRID_DIR = path.join(OUTPUT_DIR, "grids");
const ID_RE = /^\d{8}-\d{6}-[a-f0-9]{6}$/;

export type GridFit = "cover" | "contain";
export type GridFocus = "centre" | "start" | "end" | "attention";
export type GridBg = "blur" | "white" | "black";
export type GridMeta = {
  id: string;
  name: string;
  created_at: string;
  src_w: number;
  src_h: number;
  fit: GridFit;
  focus: GridFocus;
  bg: GridBg;
  warning: string;
  tile_h?: number;
};

export function cleanGridOptions(o: Record<string, unknown>) {
  const fit: GridFit = o.fit === "contain" ? "contain" : "cover";
  const focus: GridFocus = o.focus === "start" || o.focus === "end" || o.focus === "attention" ? o.focus : "centre";
  const bg: GridBg = o.bg === "white" || o.bg === "black" ? o.bg : "blur";
  return { fit, focus, bg };
}

export async function makeGrid(input: Buffer, name: string, opts: ReturnType<typeof cleanGridOptions>): Promise<GridMeta> {
  const src = sharp(input, { failOn: "none" }).rotate();
  const m = await src.metadata();
  const sw = (m.autoOrient?.width ?? m.width) || 0;
  const sh = (m.autoOrient?.height ?? m.height) || 0;
  if (!sw || !sh) throw new Error("Görsel okunamadı.");
  const flat = await src.toColourspace("srgb").png().toBuffer();

  let full: Buffer;
  if (opts.fit === "cover") {
    const wider = sw / sh > GRID.w / GRID.h;
    const position =
      opts.focus === "attention"
        ? sharp.strategy.attention
        : opts.focus === "start"
          ? wider ? "left" : "top"
          : opts.focus === "end"
            ? wider ? "right" : "bottom"
            : "centre";
    full = await sharp(flat).resize(GRID.w, GRID.h, { fit: "cover", position }).jpeg({ quality: 95, chromaSubsampling: "4:4:4" }).toBuffer();
  } else {
    const inner = await sharp(flat).resize(GRID.w, GRID.h, { fit: "inside" }).png().toBuffer({ resolveWithObject: true });
    const base =
      opts.bg === "blur"
        ? await sharp(flat).resize(Math.round(GRID.w / 4), Math.round(GRID.h / 4), { fit: "cover" }).blur(12).resize(GRID.w, GRID.h).modulate({ brightness: 0.9 }).png().toBuffer()
        : await sharp({ create: { width: GRID.w, height: GRID.h, channels: 3, background: opts.bg === "white" ? "#ffffff" : "#000000" } }).png().toBuffer();
    full = await sharp(base)
      .composite([{ input: inner.data, left: Math.round((GRID.w - inner.info.width) / 2), top: Math.round((GRID.h - inner.info.height) / 2) }])
      .jpeg({ quality: 95, chromaSubsampling: "4:4:4" })
      .toBuffer();
  }

  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const id = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}-${crypto.randomBytes(3).toString("hex")}`;
  const dir = path.join(GRID_DIR, id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "full.jpg"), full);
  for (let i = 0; i < GRID.count; i++) {
    const tile = await sharp(full).extract({ left: i * GRID.tileW, top: 0, width: GRID.tileW, height: GRID.tileH }).jpeg({ quality: 95, chromaSubsampling: "4:4:4" }).toBuffer();
    fs.writeFileSync(path.join(dir, `${i + 1}.jpg`), tile);
  }
  const warning =
    sw < GRID.w || sh < GRID.h
      ? `Yüklenen görsel ${sw}×${sh} px; 3240×1350 px'ten küçük olduğu için büyütüldü, netlik düşebilir.`
      : Math.abs(sw / sh - GRID.w / GRID.h) > 0.05 && opts.fit === "cover"
        ? `Görsel oranı 12:5 değil (${sw}×${sh}); kenarlardan kırpıldı.`
        : "";
  const meta: GridMeta = { id, name: name.slice(0, 120), created_at: d.toISOString(), src_w: sw, src_h: sh, ...opts, warning, tile_h: GRID.tileH };
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(meta));
  return meta;
}

export function listGrids(limit = 30): GridMeta[] {
  if (!fs.existsSync(GRID_DIR)) return [];
  return fs
    .readdirSync(GRID_DIR)
    .filter((n) => ID_RE.test(n))
    .sort()
    .reverse()
    .slice(0, limit)
    .map((id): GridMeta | null => {
      try {
        const m = JSON.parse(fs.readFileSync(path.join(GRID_DIR, id, "meta.json"), "utf8")) as GridMeta;
        return { ...m, tile_h: m.tile_h ?? 1440 }; // grids made before the 4:5 change were 3:4
      } catch {
        return null;
      }
    })
    .filter((x): x is GridMeta => !!x);
}

function gridDir(id: string): string | null {
  if (!ID_RE.test(id)) return null;
  const dir = path.join(GRID_DIR, id);
  return fs.existsSync(dir) ? dir : null;
}

export function gridZip(id: string): Buffer | null {
  const dir = gridDir(id);
  if (!dir) return null;
  const zip = new AdmZip();
  zip.addLocalFile(path.join(dir, "1.jpg"), "", "1-sol.jpg");
  zip.addLocalFile(path.join(dir, "2.jpg"), "", "2-orta.jpg");
  zip.addLocalFile(path.join(dir, "3.jpg"), "", "3-sag.jpg");
  zip.addLocalFile(path.join(dir, "full.jpg"), "", "tam-tasarim-3240x1350.jpg");
  zip.addFile(
    "PAYLASIM-SIRASI.txt",
    Buffer.from(
      "Instagram'da en yeni gönderi en solda görünür.\nProfilde 1-2-3 sırasıyla görünmesi için önce 3-sag.jpg, sonra 2-orta.jpg, en son 1-sol.jpg paylaşılmalıdır.\n",
      "utf8"
    )
  );
  return zip.toBuffer();
}

export function deleteGrid(id: string): boolean {
  const dir = gridDir(id);
  if (!dir) return false;
  fs.rmSync(dir, { recursive: true, force: true });
  return true;
}
