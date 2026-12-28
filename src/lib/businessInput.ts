import { HttpError } from "./http";
import { ASPECTS, cleanStyling, COMPOSITIONS, CONTENT_TYPES, isOneOf, LOGO_POSITIONS, PLACEMENT_MODES, TEXT_MODES, TEXT_POSITIONS, PANEL_SIDES } from "./content";
import { FONT_SETS } from "./fonts";
import { getDb } from "./db";

const TEXT_FIELDS = ["name", "sector", "description", "phone", "email", "instagram", "website", "address", "tone", "audience", "avoid", "style_summary"] as const;

export function businessFields(b: Record<string, unknown>) {
  const out: Record<string, string | number | null> = {};
  for (const f of TEXT_FIELDS) if (f in b) out[f] = String(b[f] ?? "").trim().slice(0, 4000);
  if ("name" in out && !out.name) throw new HttpError(400, "İşletme adı gerekli.");
  if ("colors" in b) {
    const arr = Array.isArray(b.colors) ? b.colors : [];
    const colors = arr
      .map((c) => String(c).trim())
      .map((c) => (c.startsWith("#") ? c : "#" + c))
      .filter((c) => /^#[0-9a-fA-F]{6}$/.test(c))
      .slice(0, 6);
    out.colors = JSON.stringify(colors.map((c) => c.toUpperCase()));
  }
  if ("sector_id" in b) {
    const ok = getDb().prepare("SELECT 1 FROM sectors WHERE id = ?").get(String(b.sector_id ?? ""));
    if (!ok) throw new HttpError(400, "Geçersiz sektör.");
    out.sector_id = String(b.sector_id);
  }
  if ("use_mannequin" in b) out.use_mannequin = b.use_mannequin ? 1 : 0;
  if ("use_patterns" in b) out.use_patterns = b.use_patterns ? 1 : 0;
  if ("logo_position" in b) {
    if (!isOneOf(LOGO_POSITIONS, b.logo_position)) throw new HttpError(400, "Geçersiz logo konumu.");
    out.logo_position = b.logo_position as string;
  }
  if ("font" in b) {
    if (!FONT_SETS.some((f) => f.id === b.font)) throw new HttpError(400, "Geçersiz yazı tipi.");
    out.font = b.font as string;
  }
  if ("defaults" in b) {
    const d = (b.defaults && typeof b.defaults === "object" ? b.defaults : {}) as Record<string, unknown>;
    const o: Record<string, unknown> = {};
    if (isOneOf(CONTENT_TYPES, d.content_type)) o.content_type = d.content_type;
    if (isOneOf(ASPECTS, d.aspect)) o.aspect = d.aspect;
    if (isOneOf(TEXT_MODES, d.text_mode)) o.text_mode = d.text_mode;
    if (isOneOf(TEXT_POSITIONS, d.text_position) || isOneOf(PANEL_SIDES, d.text_position)) o.text_position = d.text_position;
    if (isOneOf(PLACEMENT_MODES, d.logo_mode)) o.logo_mode = d.logo_mode;
    if (isOneOf(PLACEMENT_MODES, d.contact_mode)) o.contact_mode = d.contact_mode;
    if (Number.isInteger(Number(d.profile_id)) && Number(d.profile_id) > 0) o.profile_id = Number(d.profile_id);
    if (typeof d.auto_approve === "boolean") o.auto_approve = d.auto_approve;
    if (typeof d.cta === "string" && d.cta.trim()) o.cta = d.cta.replace(/\s+/g, " ").trim().slice(0, 40);
    if (isOneOf(COMPOSITIONS, d.composition)) o.composition = d.composition;
    if (Number.isInteger(Number(d.mannequin_id)) && Number(d.mannequin_id) > 0) o.mannequin_id = Number(d.mannequin_id);
    if (d.styling && typeof d.styling === "object") {
      const st = cleanStyling(d.styling);
      delete st.wear;
      if (Object.keys(st).length) o.styling = st;
    }
    out.defaults = JSON.stringify(o);
  }
  if ("logo_asset_id" in b) out.logo_asset_id = b.logo_asset_id ? Number(b.logo_asset_id) : null;
  return out;
}
