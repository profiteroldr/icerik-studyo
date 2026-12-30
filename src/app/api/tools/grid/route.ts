import { HttpError, json, route } from "@/lib/http";
import { cleanGridOptions, listGrids, makeGrid } from "@/lib/grid";

export const GET = route(async () => json(listGrids()));

/** Upload a wide image → 3 tiles (no AI, free). */
export const POST = route(async (req) => {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) throw new HttpError(400, "Görsel seçilmedi.");
  if (file.size > 40 * 1024 * 1024) throw new HttpError(400, "Görsel en fazla 40 MB olabilir.");
  const opts = cleanGridOptions(Object.fromEntries(form.entries()) as Record<string, unknown>);
  try {
    return json(await makeGrid(Buffer.from(await file.arrayBuffer()), file.name || "grid", opts));
  } catch (e) {
    throw new HttpError(400, (e as Error).message || "Görsel işlenemedi.");
  }
});
