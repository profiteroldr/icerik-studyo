import { HttpError, json, route } from "@/lib/http";
import { backupConfig, listBackups, runBackupNow, setBackupConfig } from "@/lib/autoBackup";

export const GET = route(async () => json({ ...backupConfig(), list: listBackups() }));

export const PUT = route(async (req) => {
  setBackupConfig(await req.json());
  return json({ ...backupConfig(), list: listBackups() });
});

/** "Şimdi yedekle" */
export const POST = route(async () => {
  try {
    const name = await runBackupNow();
    return json({ name, ...backupConfig(), list: listBackups() });
  } catch (e) {
    throw new HttpError(400, (e as Error).message);
  }
});
