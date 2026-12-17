import { intParam, json, route } from "@/lib/http";
import { getProvider, testProvider } from "@/lib/providers";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (_req, { params }) => {
  const p = getProvider(intParam((await params).id));
  try {
    return json({ ok: true, message: await testProvider(p) });
  } catch (e) {
    return json({ ok: false, message: "Bağlantı başarısız: " + (e as Error).message });
  }
});
