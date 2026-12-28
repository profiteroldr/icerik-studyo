import { getDb } from "./db";
import type { Sector } from "./sectorSeeds";
export { BUILTIN_SECTORS, type Sector } from "./sectorSeeds";

type Row = Omit<Sector, "categories"> & { categories: string };
const toSector = (r: Row): Sector => {
  let categories: string[] = [];
  try {
    categories = JSON.parse(r.categories);
  } catch {}
  return { ...r, categories };
};

export function listSectors(): Sector[] {
  return (getDb().prepare("SELECT * FROM sectors ORDER BY sort, name").all() as Row[]).map(toSector);
}

export function getSector(id: string | null | undefined): Sector | null {
  const r = getDb().prepare("SELECT * FROM sectors WHERE id = ?").get(id ?? "") as Row | undefined;
  return r ? toSector(r) : null;
}

export function cleanSectorInput(b: Record<string, unknown>) {
  const str = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const cats = (Array.isArray(b.categories) ? b.categories : typeof b.categories === "string" ? b.categories.split("\n") : [])
    .map((c) => str(c, 60))
    .filter(Boolean)
    .slice(0, 30);
  return {
    name: str(b.name, 60),
    use_mannequin: b.use_mannequin ? 1 : 0,
    use_patterns: b.use_patterns ? 1 : 0,
    categories: [...new Set(cats)],
    guide_tr: str(b.guide_tr, 3000),
    guide_en: str(b.guide_en, 3000),
  };
}

export function slugify(name: string) {
  const map: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };
  return (
    name
      .toLocaleLowerCase("tr")
      .replace(/[çğıöşüâîû]/g, (c) => map[c] ?? c)
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 30) || "sektor"
  );
}
