import { HttpError, json, route } from "@/lib/http";
import { deleteGrid, gridZip } from "@/lib/grid";

type Ctx = { params: Promise<{ id: string }> };

/** ZIP with the three posts, the full design and the posting order note. */
export const GET = route<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  const buf = gridZip(id);
  if (!buf) throw new HttpError(404, "Grid bulunamadı.");
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="grid-${id}.zip"` },
  });
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  if (!deleteGrid(id)) throw new HttpError(404, "Grid bulunamadı.");
  return json({ ok: true });
});
