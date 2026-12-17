import fs from "fs";
import { HttpError, route } from "@/lib/http";
import { resolveDataFile } from "@/lib/paths";
import { contentTypeFor } from "@/lib/storage";

type Ctx = { params: Promise<{ path: string[] }> };

export const GET = route<Ctx>(async (req, { params }) => {
  const rel = (await params).path.join("/");
  const full = resolveDataFile(rel);
  if (!full || !fs.existsSync(full)) throw new HttpError(404, "Dosya bulunamadı.");
  const sp = new URL(req.url).searchParams;
  const headers: Record<string, string> = {
    "Content-Type": contentTypeFor(full),
    "Cache-Control": "private, max-age=31536000, immutable",
  };
  if (sp.get("download")) {
    const name = (sp.get("name") || rel.split("/").pop() || "icerik.png").replace(/[^\w.\-]/g, "_");
    headers["Content-Disposition"] = `attachment; filename="${name}"`;
  }
  return new Response(new Uint8Array(fs.readFileSync(full)), { headers });
});
