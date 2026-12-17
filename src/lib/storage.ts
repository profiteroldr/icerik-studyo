import fs from "fs";
import path from "path";
import sharp from "sharp";
import { DATA_DIR, OUTPUT_DIR, UPLOAD_DIR, ensureDirs, resolveDataFile } from "./paths";
import { randomToken } from "./crypto";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export async function saveUpload(buf: Buffer, kind: string) {
  if (buf.length > MAX_UPLOAD_BYTES) throw new Error("Dosya 25 MB'tan büyük olamaz.");
  ensureDirs();
  let img = sharp(buf, { failOn: "none" }).rotate();
  const meta = await img.metadata();
  if (!meta.width || !meta.height) throw new Error("Görsel okunamadı.");
  const max = kind === "logo" ? 1200 : 2048;
  img = img.resize({ width: max, height: max, fit: "inside", withoutEnlargement: true });
  const keepAlpha = kind === "logo" || meta.hasAlpha;
  const ext = keepAlpha ? "png" : "jpg";
  const out = keepAlpha ? await img.png().toBuffer({ resolveWithObject: true }) : await img.jpeg({ quality: 90 }).toBuffer({ resolveWithObject: true });
  const name = `${Date.now()}-${randomToken().slice(0, 10)}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), out.data);
  return { file: `uploads/${name}`, width: out.info.width, height: out.info.height };
}

export async function saveOutput(buf: Buffer, suffix = "") {
  ensureDirs();
  const name = `${Date.now()}-${randomToken().slice(0, 10)}${suffix}.png`;
  fs.writeFileSync(path.join(OUTPUT_DIR, name), buf);
  return `outputs/${name}`;
}

export function readDataFile(rel: string): Buffer {
  const full = resolveDataFile(rel);
  if (!full || !fs.existsSync(full)) throw new Error("Dosya bulunamadı: " + rel);
  return fs.readFileSync(full);
}

export function deleteDataFile(rel: string | null | undefined) {
  if (!rel) return;
  const full = resolveDataFile(rel);
  if (full && fs.existsSync(full)) fs.unlinkSync(full);
}

/** Downscaled data URL for sending to AI models. */
export async function toDataUrl(rel: string, max = 1536): Promise<string> {
  const img = sharp(readDataFile(rel)).resize({ width: max, height: max, fit: "inside", withoutEnlargement: true });
  const meta = await sharp(readDataFile(rel)).metadata();
  if (meta.hasAlpha) {
    const b = await img.png().toBuffer();
    return `data:image/png;base64,${b.toString("base64")}`;
  }
  const b = await img.jpeg({ quality: 88 }).toBuffer();
  return `data:image/jpeg;base64,${b.toString("base64")}`;
}

export function dataUrlToBuffer(url: string): Buffer {
  const m = url.match(/^data:[^;]+;base64,(.*)$/s);
  if (!m) throw new Error("Geçersiz görsel verisi.");
  return Buffer.from(m[1], "base64");
}

export function contentTypeFor(file: string) {
  const ext = path.extname(file).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  return "application/octet-stream";
}

export { DATA_DIR };
