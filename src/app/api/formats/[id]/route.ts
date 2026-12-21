import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { getFormat } from "@/lib/repo";
import { cleanFidelity, cleanFormatSettings } from "@/lib/formats";
import { cleanTextRules } from "@/lib/content";

type Ctx = { params: Promise<{ id: string }> };

const exampleOk = (businessId: number) => (eid: number) =>
  !!getDb().prepare("SELECT 1 FROM type_examples WHERE id = ? AND business_id = ?").get(eid, businessId);

export const GET = route<Ctx>(async (_req, { params }) => {
  const f = getFormat(intParam((await params).id));
  if (!f) throw new HttpError(404, "Format bulunamadı.");
  return json(f);
});

/** Edit name, text rules, fidelity, strict retry, the strict example – and optionally settings. */
export const PUT = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  const f = getFormat(id);
  if (!f) throw new HttpError(404, "Format bulunamadı.");
  const b = (await req.json()) as Record<string, unknown>;
  const name = "name" in b ? String(b.name ?? "").replace(/\s+/g, " ").trim().slice(0, 60) || f.name : f.name;
  const settings = "settings" in b ? cleanFormatSettings(b.settings, f.business_id, exampleOk(f.business_id)) : { ...f.settings };
  if ("example_id" in b) {
    const eid = Number(b.example_id) || null;
    settings.example_id = eid && exampleOk(f.business_id)(eid) ? eid : null;
  }
  const rules = "text_rules" in b ? cleanTextRules(b.text_rules) : f.text_rules;
  const fidelity = "fidelity" in b ? cleanFidelity(b.fidelity) : f.fidelity;
  const retry = "strict_retry" in b ? (b.strict_retry ? 1 : 0) : f.strict_retry;
  getDb()
    .prepare("UPDATE formats SET name = ?, settings = ?, text_rules = ?, fidelity = ?, strict_retry = ?, updated_at = datetime('now') WHERE id = ?")
    .run(name, JSON.stringify(settings), JSON.stringify(rules), fidelity, retry, id);
  return json(getFormat(id));
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  if (!getFormat(id)) throw new HttpError(404, "Format bulunamadı.");
  getDb().prepare("DELETE FROM formats WHERE id = ?").run(id);
  return json({ ok: true });
});
