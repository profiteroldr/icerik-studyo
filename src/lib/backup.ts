import fs from "fs";
import path from "path";
import AdmZip from "adm-zip";
import { closeDb, getDb } from "./db";
import { DATA_DIR, DB_PATH, OUTPUT_DIR, SECRET_PATH, TMP_DIR, UPLOAD_DIR, ensureDirs } from "./paths";
import { resetKeyCache } from "./crypto";
import { clearModelCache } from "./providers";

export async function createBackup(): Promise<Buffer> {
  ensureDirs();
  const tmpDb = path.join(TMP_DIR, `backup-${Date.now()}.db`);
  await getDb().backup(tmpDb);
  try {
    const zip = new AdmZip();
    zip.addLocalFile(tmpDb, "", "app.db");
    if (fs.existsSync(SECRET_PATH)) zip.addLocalFile(SECRET_PATH, "", "secret.key");
    zip.addLocalFolder(UPLOAD_DIR, "uploads");
    zip.addLocalFolder(OUTPUT_DIR, "outputs");
    zip.addFile("BILGI.txt", Buffer.from(
      "İçerik Üretim v1 yedeği.\nBu dosya şifreli API anahtarlarını ve onları çözen anahtarı (secret.key) içerir; güvenli bir yerde saklayın.\n"
    ));
    return zip.toBuffer();
  } finally {
    fs.rmSync(tmpDb, { force: true });
  }
}

export function restoreBackup(buf: Buffer) {
  let zip: AdmZip;
  try {
    zip = new AdmZip(buf);
  } catch {
    throw new Error("Geçerli bir yedek (ZIP) dosyası değil.");
  }
  const entries = zip.getEntries();
  if (!entries.some((e) => e.entryName === "app.db")) throw new Error("Yedek dosyasında veritabanı (app.db) bulunamadı.");

  closeDb();
  for (const f of [DB_PATH, DB_PATH + "-wal", DB_PATH + "-shm"]) fs.rmSync(f, { force: true });
  fs.rmSync(UPLOAD_DIR, { recursive: true, force: true });
  fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
  ensureDirs();

  const root = path.resolve(DATA_DIR) + path.sep;
  for (const e of entries) {
    if (e.isDirectory) continue;
    const name = e.entryName.replace(/\\/g, "/");
    // v18: outputs/grids/<id>/… is nested one level deeper
    const allowed =
      name === "app.db" ||
      name === "secret.key" ||
      /^(uploads|outputs)\/[^/]+$/.test(name) ||
      /^outputs\/grids\/[\w-]+\/[\w.-]+$/.test(name);
    if (!allowed || name.includes("..")) continue;
    const target = path.resolve(DATA_DIR, name);
    if (!target.startsWith(root)) continue;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, e.getData());
  }
  resetKeyCache();
  clearModelCache();
  getDb();
}
