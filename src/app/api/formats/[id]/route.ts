import { getDb } from "@/lib/db";
import { HttpError, intParam, json, route } from "@/lib/http";
import { fileInUse, getFormat } from "@/lib/repo";
import { deleteDataFile } from "@/lib/storage";
import { ASPECTS, COMPOSITIONS, CONTENT_TYPES, PANEL_SIDES, TEXT_POSITIONS } from "@/lib/content";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = route<Ctx>(async (req, { params }) => {
  const id = intParam((await params).id);
  const f = getFormat(id);
  if (!f) throw new HttpError(404, "Format bulunamadı.");
  const b = (await req.json()) as Record<string, unknown>;
  const pick = <T extends { id: string }>(list: readonly T[], v: unknown, cur: string) => (list.some((x) => x.id === v) ? String(v) : cur);
  const name = typeof b.name === "string" && b.name.trim() ? b.name.replace(/\s+/g, " ").trim().slice(0, 40) : f.name;
  const summary = typeof b.summary === "string" ? b.summary.replace(/\s+/g, " ").trim().slice(0, 1200) : f.summary;
  // An edited summary makes the automatic English version stale – drop it (the plan already carries the summary).
  const summaryEn = summary === f.summary ? f.summary_en : "";
  getDb()
    .prepare("UPDATE formats SET name = ?, summary = ?, summary_en = ?, content_type = ?, aspect = ?, composition = ?, text_position = ?, full_design = ?, design_mode = ?, panel_side = ? WHERE id = ?")
    .run(
      name,
      summary,
      summaryEn,
      pick(CONTENT_TYPES, b.content_type, f.content_type),
      pick(ASPECTS, b.aspect, f.aspect),
      pick(COMPOSITIONS, b.composition, f.composition),
      pick(TEXT_POSITIONS, b.text_position, f.text_position),
      "full_design" in b ? (b.full_design ? 1 : 0) : f.full_design,
      b.design_mode === "system" || b.design_mode === "ai" ? b.design_mode : f.design_mode,
      pick(PANEL_SIDES, b.panel_side, f.panel_side),
      id
    );
  return json(getFormat(id));
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const id = intParam((await params).id);
  const f = getFormat(id);
  if (!f) throw new HttpError(404, "Format bulunamadı.");
  getDb().prepare("DELETE FROM formats WHERE id = ?").run(id);
  if (!fileInUse(f.file)) deleteDataFile(f.file);
  return json({ ok: true });
});
