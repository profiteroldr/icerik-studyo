import { HttpError, intParam, json, route } from "@/lib/http";
import { getBusiness } from "@/lib/repo";
import { readProductPage } from "@/lib/productImport";

type Ctx = { params: Promise<{ id: string }> };

/** Step 1: read the page and return an editable preview (nothing is saved). */
export const POST = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  if (!getBusiness(id)) throw new HttpError(404, "İşletme bulunamadı.");
  const { url } = await req.json();
  try {
    return json(await readProductPage(String(url ?? "").trim()));
  } catch (e) {
    const err = e as Error;
    throw new HttpError(400, err.name === "TimeoutError" ? "Site zamanında yanıt vermedi." : err.message);
  }
});
