import { HttpError, intParam, json, route } from "@/lib/http";
import { deriveSize } from "@/lib/jobs";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  const { aspect } = await req.json();
  try {
    return json({ id: await deriveSize(id, String(aspect ?? "")) });
  } catch (e) {
    throw new HttpError(400, (e as Error).message);
  }
});
