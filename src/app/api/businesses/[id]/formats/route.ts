import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { getBusiness, getFormat, listFormats } from "@/lib/repo";
import { cleanFidelity, cleanFormatSettings } from "@/lib/formats";

type Ctx = { params: Promise<{ id: string }> };

function exampleOkFor(businessId: number) {
  return (eid: number) => !!getDb().prepare("SELECT 1 FROM type_examples WHERE id = ? AND business_id = ?").get(eid, businessId);
}

export const GET = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  if (!getBusiness(id)) throw new HttpError(404, "İşletme bulunamadı.");
  return json(listFormats(id));
});

/** Create a format from the current form settings. Same name → overwrite that format's settings. */
export const POST = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  if (!getBusiness(id)) throw new HttpError(404, "İşletme bulunamadı.");
  const b = (await req.json()) as { name?: string; settings?: unknown };
  const name = String(b.name ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!name) throw new HttpError(400, "Format adı girin.");
  const settings = cleanFormatSettings(b.settings, id, exampleOkFor(id));
  const db = getDb();
  const existing = db.prepare("SELECT id FROM formats WHERE business_id = ? AND name = ? COLLATE NOCASE").get(id, name) as { id: number } | undefined;
  if (existing) {
    const prev = getFormat(existing.id)!;
    // keep the chosen strict example if the new settings don't name one
    if (!settings.example_id) settings.example_id = prev.settings.example_id ?? null;
    db.prepare("UPDATE formats SET settings = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify(settings), existing.id);
    return json({ ...getFormat(existing.id), updated: true });
  }
  const info = db
    .prepare("INSERT INTO formats (business_id, name, settings, text_rules, fidelity) VALUES (?, ?, ?, '{}', ?)")
    .run(id, name, JSON.stringify(settings), cleanFidelity("guided"));
  return json({ ...getFormat(Number(info.lastInsertRowid)), updated: false });
});

