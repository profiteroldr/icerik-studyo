import { HttpError, intParam, json, route } from "@/lib/http";
import { analyzeMannequin } from "@/lib/mannequinCreate";

type Ctx = { params: Promise<{ id: string }> };

/** One-time appearance description (editable). Used as text in plans instead of sending images. */
export const POST = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  try {
    return json({ description: await analyzeMannequin(id) });
  } catch (e) {
    throw new HttpError(400, (e as Error).message);
  }
});
