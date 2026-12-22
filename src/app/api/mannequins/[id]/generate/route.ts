import { HttpError, intParam, json, route } from "@/lib/http";
import { getMannequin } from "@/lib/repo";
import { generateMannequinSheets } from "@/lib/mannequinCreate";

type Ctx = { params: Promise<{ id: string }> };

/** Regenerate sheets of a created mannequin: { roles: ["face"] } or nothing = the missing ones. */
export const POST = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  if (!getMannequin(id)) throw new HttpError(404, "Manken bulunamadı.");
  const b = (await req.json().catch(() => ({}))) as { roles?: unknown };
  const roles = Array.isArray(b.roles) ? b.roles.filter((r): r is string => typeof r === "string") : undefined;
  try {
    generateMannequinSheets(id, roles);
  } catch (e) {
    throw new HttpError(400, (e as Error).message);
  }
  return json(getMannequin(id));
});
