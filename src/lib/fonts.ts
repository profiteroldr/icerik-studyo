import path from "path";

export const FONTS_DIR = process.env.FONTS_DIR || path.join(process.cwd(), "fonts");

export type FontSet = {
  id: string;
  label: string;
  head: { family: string; file: string };
  body: { family: string; file: string };
};

export const FONT_SETS: FontSet[] = [
  { id: "montserrat", label: "Montserrat (modern)", head: { family: "IU Montserrat Head", file: "Montserrat-ExtraBold.ttf" }, body: { family: "IU Montserrat Body", file: "Montserrat-Medium.ttf" } },
  { id: "dmsans", label: "DM Sans (sade)", head: { family: "IU DMSans Head", file: "DMSans-Bold.ttf" }, body: { family: "IU DMSans Body", file: "DMSans-Regular.ttf" } },
  { id: "opensans", label: "Open Sans (nötr)", head: { family: "IU OpenSans Head", file: "OpenSans-Bold.ttf" }, body: { family: "IU OpenSans Body", file: "OpenSans-Regular.ttf" } },
  { id: "firasans", label: "Fira Sans (dinamik)", head: { family: "Fira Sans Bold", file: "FiraSans-Bold.ttf" }, body: { family: "Fira Sans", file: "FiraSans-Regular.ttf" } },
  { id: "anton", label: "Anton (kampanya, dar)", head: { family: "Anton", file: "Anton-Regular.ttf" }, body: { family: "IU OpenSans Body", file: "OpenSans-Regular.ttf" } },
  { id: "archivo", label: "Archivo Black (güçlü)", head: { family: "Archivo Black", file: "ArchivoBlack-Regular.ttf" }, body: { family: "IU DMSans Body", file: "DMSans-Regular.ttf" } },
  { id: "crimson", label: "Crimson Text (premium, serif)", head: { family: "Crimson Text Bold", file: "CrimsonText-Bold.ttf" }, body: { family: "Crimson Text", file: "CrimsonText-Regular.ttf" } },
  { id: "bitter", label: "Bitter (sıcak, serif)", head: { family: "IU Bitter Head", file: "Bitter-Bold.ttf" }, body: { family: "IU Bitter Body", file: "Bitter-Regular.ttf" } },
];

export function fontSet(id: string | null | undefined): FontSet {
  return FONT_SETS.find((f) => f.id === id) ?? FONT_SETS[0];
}

export function fontPath(file: string) {
  return path.join(/*turbopackIgnore: true*/ FONTS_DIR, file);
}
