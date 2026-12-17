import { NextResponse } from "next/server";
import { HttpError, route } from "@/lib/http";
import { restoreBackup } from "@/lib/backup";
import { getDb } from "@/lib/db";

export const POST = route(async (req) => {
  const running = getDb().prepare("SELECT COUNT(*) c FROM jobs WHERE status IN ('queued','running')").get() as { c: number };
  if (running.c > 0) throw new HttpError(400, "Devam eden üretim varken geri yükleme yapılamaz.");
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) throw new HttpError(400, "Yedek dosyası seçin.");
  restoreBackup(Buffer.from(await file.arrayBuffer()));
  // Sessions come from the restored database; the user may need to log in again.
  return NextResponse.json({ ok: true });
});
