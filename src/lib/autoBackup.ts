import fs from "fs";
import path from "path";
import { createBackup } from "./backup";
import { DATA_DIR } from "./paths";
import { getSetting, setSetting } from "./settings";

/** Automatic daily backups (v16) – kept in DATA_DIR/backups, the oldest are removed beyond "keep". */
export const BACKUP_DIR = path.join(DATA_DIR, "backups");
const NAME_RE = /^yedek-\d{8}-\d{4}\.zip$/;
const DAY = 24 * 3600 * 1000;

export type BackupConfig = { auto: boolean; keep: number; last: string | null };

export function backupConfig(): BackupConfig {
  const keep = Number(getSetting("backup.keep"));
  return {
    auto: getSetting("backup.auto") !== "0", // on by default
    keep: Number.isFinite(keep) && keep >= 1 ? Math.min(30, Math.round(keep)) : 7,
    last: getSetting("backup.last"),
  };
}

export function setBackupConfig(c: { auto?: unknown; keep?: unknown }) {
  if (typeof c.auto === "boolean") setSetting("backup.auto", c.auto ? "1" : "0");
  if (c.keep !== undefined) {
    const k = Math.round(Number(c.keep));
    if (Number.isFinite(k) && k >= 1 && k <= 30) setSetting("backup.keep", String(k));
  }
  prune();
}

export function listBackups() {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  return fs
    .readdirSync(BACKUP_DIR)
    .filter((n) => NAME_RE.test(n))
    .map((name) => {
      const st = fs.statSync(path.join(BACKUP_DIR, name));
      return { name, size: st.size, created_at: st.mtime.toISOString() };
    })
    .sort((a, b) => (a.name < b.name ? 1 : -1));
}

/** Absolute path of a stored backup, or null for anything that isn't one. */
export function backupPath(name: string): string | null {
  if (!NAME_RE.test(name)) return null;
  const p = path.join(BACKUP_DIR, name);
  return fs.existsSync(p) ? p : null;
}

function prune() {
  const { keep } = backupConfig();
  for (const b of listBackups().slice(keep)) fs.rmSync(path.join(BACKUP_DIR, b.name), { force: true });
}

let running = false;
export async function runBackupNow(): Promise<string> {
  if (running) throw new Error("Bir yedekleme zaten sürüyor.");
  running = true;
  try {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    let name = `yedek-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.zip`;
    if (fs.existsSync(path.join(BACKUP_DIR, name))) fs.rmSync(path.join(BACKUP_DIR, name));
    const buf = await createBackup();
    const tmp = path.join(BACKUP_DIR, name + ".part");
    fs.writeFileSync(tmp, buf);
    fs.renameSync(tmp, path.join(BACKUP_DIR, name));
    setSetting("backup.last", d.toISOString());
    prune();
    return name;
  } finally {
    running = false;
  }
}

async function tick() {
  try {
    const c = backupConfig();
    if (!c.auto) return;
    if (c.last && Date.now() - new Date(c.last).getTime() < DAY) return;
    const name = await runBackupNow();
    console.log("otomatik yedek alındı:", name);
  } catch (e) {
    console.error("otomatik yedek", e);
  }
}

const g = globalThis as unknown as { __iuBackupTimer?: ReturnType<typeof setInterval> };
/** Start the hourly check once per process (called from instrumentation). */
export function startAutoBackup() {
  if (g.__iuBackupTimer) return;
  setTimeout(tick, 2 * 60 * 1000).unref?.();
  g.__iuBackupTimer = setInterval(tick, 60 * 60 * 1000);
  g.__iuBackupTimer.unref?.();
}
