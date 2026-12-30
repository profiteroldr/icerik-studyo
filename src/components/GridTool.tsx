"use client";
import { useEffect, useMemo, useState } from "react";
import { api, fileUrl } from "./api";
import { ask, notify } from "./Dialogs";

type Grid = { tile_h?: number; id: string; name: string; created_at: string; src_w: number; src_h: number; fit: string; focus: string; bg: string; warning: string };

const FOCUS = [
  { id: "centre", label: "Orta" },
  { id: "start", label: "Sol / Üst" },
  { id: "end", label: "Sağ / Alt" },
  { id: "attention", label: "Otomatik (en canlı bölge)" },
];
const tile = (g: Grid, n: number | "full") => `outputs/grids/${g.id}/${n}.jpg`;

/** Ek özellikler → 3'lü grid: one 3240×1350 design split into three 1080×1350 posts. No AI, free. */
export default function GridTool() {
  const [file, setFile] = useState<File | null>(null);
  const [fit, setFit] = useState("cover");
  const [focus, setFocus] = useState("centre");
  const [bg, setBg] = useState("blur");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Grid | null>(null);
  const [history, setHistory] = useState<Grid[]>([]);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const load = () => api<Grid[]>("/api/tools/grid").then(setHistory).catch(() => {});
  useEffect(() => {
    load();
  }, []);

  const wider = dims ? dims.w / dims.h > 12 / 5 : true;
  const objPos = focus === "start" ? (wider ? "left center" : "center top") : focus === "end" ? (wider ? "right center" : "center bottom") : "center";

  async function make() {
    if (!file) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("fit", fit);
      form.set("focus", focus);
      form.set("bg", bg);
      const g = await api<Grid>("/api/tools/grid", { form });
      setResult(g);
      notify("3'lü grid hazır.", "ok");
      if (g.warning) notify(g.warning, "info");
      load();
    } catch (e) {
      notify((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }
  async function remove(g: Grid) {
    if (!(await ask("Bu grid silinsin mi?", { danger: true, okLabel: "Sil" }))) return;
    try {
      await api(`/api/tools/grid/${g.id}`, { method: "DELETE" });
      if (result?.id === g.id) setResult(null);
      notify("Grid silindi.", "ok");
      load();
    } catch (e) {
      notify((e as Error).message, "err");
    }
  }

  return (
    <div className="stack">
      <div className="card stack">
        <div>
          <h2 style={{ margin: 0 }}>3'lü Grid</h2>
          <div className="muted small" style={{ marginTop: 4 }}>
            Geniş tasarımı (3240 × 1350 px, 12:5) üç ayrı gönderiye (her biri 1080 × 1350 px, 4:5) böler. Yapay zekâ kullanılmaz, ücretsizdir.
          </div>
        </div>
        <label className="gridupload">
          <input
            type="file"
            accept="image/*"
            style={{ display: "none" }}
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              setDims(null);
              setResult(null);
              e.target.value = "";
            }}
          />
          {file ? (
            <div className="gridframe" style={{ background: fit === "contain" ? (bg === "white" ? "#fff" : bg === "black" ? "#000" : "#888") : "#111" }}>
              {fit === "contain" && bg === "blur" && <img src={preview} alt="" className="gridblur" />}
              <img
                src={preview}
                alt=""
                onLoad={(e) => setDims({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                style={{ objectFit: fit === "contain" ? "contain" : "cover", objectPosition: objPos }}
              />
              <span className="gridline" style={{ left: "33.333%" }} />
              <span className="gridline" style={{ left: "66.666%" }} />
              {[1, 2, 3].map((n) => (
                <span key={n} className="gridnum" style={{ left: `${(n - 1) * 33.333}%` }}>{n}</span>
              ))}
            </div>
          ) : (
            <div className="gridempty">
              <strong>+ Geniş görsel yükle</strong>
              <span className="muted small">Önerilen: 3240 × 1350 px (JPG / PNG / WEBP)</span>
            </div>
          )}
        </label>
        {file && dims && (
          <div className={`small ${dims.w < 3240 || dims.h < 1350 ? "msg err" : "muted"}`} style={{ margin: 0 }}>
            {file.name} · {dims.w} × {dims.h} px
            {dims.w < 3240 || dims.h < 1350 ? " – 3240 × 1350 px'ten küçük; büyütülecek, netlik düşebilir." : ""}
            {Math.abs(dims.w / dims.h - 12 / 5) > 0.05 ? ` · Oran 12:5 değil; ${fit === "cover" ? "kenarlardan kırpılacak" : "boşluklar doldurulacak"}.` : " · Oran doğru (12:5)."}
          </div>
        )}
        <div className="grid2">
          <div className="field">
            <span>Yerleşim</span>
            <div className="seg">
              <button type="button" className={fit === "cover" ? "on" : ""} onClick={() => setFit("cover")}>Kırp ve doldur</button>
              <button type="button" className={fit === "contain" ? "on" : ""} onClick={() => setFit("contain")}>Tamamını sığdır</button>
            </div>
          </div>
          {fit === "cover" ? (
            <label className="field">
              <span>Kırpma odağı</span>
              <select value={focus} onChange={(e) => setFocus(e.target.value)}>
                {FOCUS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </label>
          ) : (
            <div className="field">
              <span>Boşluk dolgusu</span>
              <div className="seg">
                {[
                  ["blur", "Bulanık"],
                  ["white", "Beyaz"],
                  ["black", "Siyah"],
                ].map(([id, l]) => (
                  <button key={id} type="button" className={bg === id ? "on" : ""} onClick={() => setBg(id)}>{l}</button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="row">
          <button className="btn primary" disabled={!file || busy} onClick={make}>{busy ? "Bölünüyor…" : "Grid oluştur"}</button>
          {file && <button className="btn" onClick={() => { setFile(null); setResult(null); }}>Temizle</button>}
        </div>
      </div>

      {result && <GridResult g={result} />}

      {history.length > 0 && (
        <div className="card stack">
          <h3 style={{ margin: 0 }}>Önceki gridler</h3>
          <div className="gridhistory">
            {history.map((g) => (
              <div key={g.id} className={`gridhist ${result?.id === g.id ? "on" : ""}`}>
                <img src={fileUrl(tile(g, "full"))} alt="" onClick={() => setResult(g)} title="Göster" />
                <div className="row between small">
                  <span className="muted" title={g.name}>{new Date(g.created_at).toLocaleString("tr-TR")}</span>
                  <span className="row" style={{ gap: 4 }}>
                    <a className="btn small" href={`/api/tools/grid/${g.id}`}>ZIP</a>
                    <button className="btn small danger" onClick={() => remove(g)}>Sil</button>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function GridResult({ g }: { g: Grid }) {
  const names = ["1-sol", "2-orta", "3-sag"];
  return (
    <div className="card stack">
      <div className="row between">
        <h3 style={{ margin: 0 }}>Sonuç</h3>
        <span className="row" style={{ gap: 6 }}>
          <a className="btn small" href={fileUrl(tile(g, "full"), "tam-tasarim-3240x1350.jpg")}>Tam tasarımı indir</a>
          <a className="btn primary small" href={`/api/tools/grid/${g.id}`}>Hepsini indir (ZIP)</a>
        </span>
      </div>
      {g.warning && <div className="msg err small" style={{ margin: 0 }}>{g.warning}</div>}
      <div className="gridtiles">
        {[1, 2, 3].map((n) => (
          <div key={n} className="gridtile">
            <img src={fileUrl(tile(g, n))} alt={`Gönderi ${n}`} />
            <div className="row between small">
              <span>
                <strong>{n}</strong> · {g.tile_h === 1440 ? "1080 × 1440" : "1080 × 1350"} · {n === 3 ? "1. paylaş" : n === 2 ? "2. paylaş" : "3. paylaş"}
              </span>
              <a className="btn small" href={fileUrl(tile(g, n), `${names[n - 1]}.jpg`)}>İndir</a>
            </div>
          </div>
        ))}
      </div>
      <div className="muted small">
        <strong>Paylaşım sırası:</strong> Instagram'da en yeni gönderi en solda görünür. Profilde 1-2-3 sırasıyla görünmesi için önce <strong>3</strong>'ü, sonra <strong>2</strong>'yi, en son
        <strong> 1</strong>'i paylaş. Gridin bozulmaması için aralara başka gönderi atma.
      </div>
    </div>
  );
}
