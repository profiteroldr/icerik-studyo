import { HttpError } from "./http";
import { isOneOf, LOGO_POSITIONS } from "./content";
import { FONT_SETS } from "./fonts";

const TEXT_FIELDS = ["name", "sector", "description", "phone", "email", "instagram", "website", "address", "tone", "audience", "avoid"] as const;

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
  if ("logo_position" in b) {
    if (!isOneOf(LOGO_POSITIONS, b.logo_position)) throw new HttpError(400, "Geçersiz logo konumu.");
    out.logo_position = b.logo_position as string;
  }
  if ("font" in b) {
    if (!FONT_SETS.some((f) => f.id === b.font)) throw new HttpError(400, "Geçersiz yazı tipi.");
    out.font = b.font as string;
  }
  if ("logo_asset_id" in b) out.logo_asset_id = b.logo_asset_id ? Number(b.logo_asset_id) : null;
  return out;
}
