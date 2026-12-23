import { HttpError, intParam, json, route } from "@/lib/http";
import { createVariants } from "@/lib/jobs";

type Ctx = { params: Promise<{ id: string }> };

/** Headline A/B variants on the same image (one cheap text call, free stamping). */
export const POST = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  const b = await req.json().catch(() => ({}));
  try {
    const ids = await createVariants(id, Number(b.count) || 3);
    return json({ ids });
  } catch (e) {
    throw new HttpError(400, (e as Error).message);
  }
});
