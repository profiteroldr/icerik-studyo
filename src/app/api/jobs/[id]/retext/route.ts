import { HttpError, intParam, json, route } from "@/lib/http";
import { retextJob } from "@/lib/jobs";
import { cleanExtras } from "@/lib/content";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  const b = await req.json();
  try {
    const newId = await retextJob(id, {
      headline: String(b.headline ?? "").slice(0, 200),
      subtext: String(b.subtext ?? "").slice(0, 300),
      cta: String(b.cta ?? "").slice(0, 100),
      items: Array.isArray(b.items) ? b.items.map(String) : undefined,
      position: typeof b.position === "string" ? b.position : undefined,
      extras: "extras" in b ? cleanExtras(b.extras) : undefined,
    });
    return json({ id: newId });
  } catch (e) {
    throw new HttpError(400, (e as Error).message);
  }
});
