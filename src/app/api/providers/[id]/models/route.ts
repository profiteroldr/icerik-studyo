import { intParam, json, route } from "@/lib/http";
import { getProvider, listModels } from "@/lib/providers";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (req, { params }) => {
  const p = getProvider(intParam((await params).id));
  const kind = new URL(req.url).searchParams.get("kind") === "image" ? "image" : "text";
  let list = await listModels(p);
  if (kind === "image") list = list.filter((m) => !m.outputs || m.outputs.includes("image"));
  else list = list.filter((m) => !m.outputs || m.outputs.includes("text")).filter((m) => !m.inputs || m.inputs.includes("image"));
  return json(list);
});
