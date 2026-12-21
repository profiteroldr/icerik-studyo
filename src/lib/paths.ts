import path from "path";
import fs from "fs";

export const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
export const OUTPUT_DIR = path.join(DATA_DIR, "outputs");
export const TMP_DIR = path.join(DATA_DIR, "tmp");
export const DB_PATH = path.join(DATA_DIR, "app.db");
export const SECRET_PATH = path.join(DATA_DIR, "secret.key");

export function ensureDirs() {
  for (const d of [DATA_DIR, UPLOAD_DIR, OUTPUT_DIR, TMP_DIR]) {
    fs.mkdirSync(d, { recursive: true });
  }
}

/** Resolve a stored relative file path ("uploads/x.jpg") safely inside DATA_DIR. */
export function resolveDataFile(rel: string): string | null {
  const full = path.resolve(/*turbopackIgnore: true*/ DATA_DIR, rel);
  const root = path.resolve(/*turbopackIgnore: true*/ DATA_DIR) + path.sep;
  if (!full.startsWith(root)) return null;
  const top = path.relative(DATA_DIR, full).split(path.sep)[0];
  if (top !== "uploads" && top !== "outputs") return null;
  return full;
}
