import fs from "fs";
import { HttpError, route } from "@/lib/http";
import { FONT_SETS, fontPath } from "@/lib/fonts";

type Ctx = { params: Promise<{ file: string }> };

const ALLOWED = new Set(FONT_SETS.flatMap((f) => [f.head.file, f.body.file]));

export const GET = route<Ctx>(async (_req, { params }) => {
  const file = (await params).file;
  if (!ALLOWED.has(file)) throw new HttpError(404, "Yazı tipi bulunamadı.");
  return new Response(new Uint8Array(fs.readFileSync(fontPath(file))), {
    headers: { "Content-Type": "font/ttf", "Cache-Control": "private, max-age=31536000, immutable" },
  });
});
