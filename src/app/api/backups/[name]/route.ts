import fs from "fs";
import { HttpError, json, route } from "@/lib/http";
import { backupPath } from "@/lib/autoBackup";

type Ctx = { params: Promise<{ name: string }> };

export const GET = route<Ctx>(async (_req, { params }) => {
  const { name } = await params;
  const p = backupPath(name);
  if (!p) throw new HttpError(404, "Yedek bulunamadı.");
  return new Response(new Uint8Array(fs.readFileSync(p)), {
    headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${name}"` },
  });
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const { name } = await params;
  const p = backupPath(name);
  if (!p) throw new HttpError(404, "Yedek bulunamadı.");
  fs.rmSync(p, { force: true });
  return json({ ok: true });
});
