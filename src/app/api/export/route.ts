import AdmZip from "adm-zip";
import { HttpError, route } from "@/lib/http";
import { getBusiness, getJob } from "@/lib/repo";
import { readDataFile } from "@/lib/storage";
import { contentTypeLabel } from "@/lib/content";

function slug(s: string) {
  return s
    .toLocaleLowerCase("tr")
    .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

function csvCell(v: string | number) {
  const s = String(v ?? "");
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** ZIP with the selected images, one caption .txt per image and a CSV (Excel-friendly, ";" separated). */
export const POST = route(async (req) => {
  const b = await req.json();
  const ids: number[] = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter((n: number) => Number.isInteger(n) && n > 0).slice(0, 300);
  if (!ids.length) throw new HttpError(400, "İndirilecek içerik seçin.");
  const zip = new AdmZip();
  const rows: (string | number)[][] = [["No", "Dosya", "İşletme", "Tür", "Boyut", "Tarih", "Başlık", "Destek metni", "CTA", "Açıklama", "Hashtagler", "Açıklama + hashtag"]];
  let n = 0;
  for (const id of ids) {
    const j = getJob(id);
    if (!j || j.status !== "done" || !j.output_file) continue;
    n++;
    const bname = getBusiness(j.business_id)?.name ?? "isletme";
    const base = `${String(n).padStart(3, "0")}-${slug(bname)}-${slug(j.plan?.headline || contentTypeLabel(j.content_type)) || "icerik"}-${j.aspect.replace(":", "x")}`;
    const full = [j.caption.trim(), j.hashtags.join(" ")].filter(Boolean).join("\n\n");
    try {
      zip.addFile(`${base}.png`, readDataFile(j.output_file));
    } catch {
      continue;
    }
    zip.addFile(`${base}.txt`, Buffer.from(full, "utf8"));
    rows.push([n, `${base}.png`, bname, contentTypeLabel(j.content_type), j.aspect, j.created_at, j.plan?.headline ?? "", j.plan?.subtext ?? "", j.plan?.cta ?? "", j.caption, j.hashtags.join(" "), full]);
  }
  if (!n) throw new HttpError(400, "Seçilenler arasında indirilebilir (tamamlanmış) içerik yok.");
  const csv = "\ufeff" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n");
  zip.addFile("aciklamalar.csv", Buffer.from(csv, "utf8"));
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  return new Response(new Uint8Array(zip.toBuffer()), {
    headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="icerikler-${stamp}.zip"` },
  });
});
