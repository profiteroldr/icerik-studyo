"use client";
import { useState } from "react";
import { api } from "./api";
import type { Asset } from "./types";

type Preview = { url: string; name: string; price: string; description: string; images: string[]; source: string };
export type ImportResult = { assets: Asset[]; name: string; price: string };

/** Import a product from any e-commerce link: read → edit everything → save. */
export default function ImportModal({ businessId, onClose, onDone }: { businessId: number; onClose: () => void; onDone: (r: ImportResult) => void }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [p, setP] = useState<Preview | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [extraImg, setExtraImg] = useState("");
  const [kind, setKind] = useState<"product" | "model">("product");
  const [analyze, setAnalyze] = useState(true);

  async function read() {
    setBusy(true);
    setErr("");
    setInfo("");
    try {
      const r = await api<Preview>(`/api/businesses/${businessId}/import-url`, { body: { url } });
      setP(r);
      setPicked(r.images.slice(0, 1));
      setInfo(`Bilgiler okundu (${r.source}). Kontrol edip gerekirse düzelt.`);
    } catch (e) {
      setErr((e as Error).message);
      setP({ url, name: "", price: "", description: "", images: [], source: "elle" });
      setPicked([]);
    } finally {
      setBusy(false);
    }
  }

  function addImage() {
    const u = extraImg.trim();
    if (!/^https?:\/\//.test(u) || !p) return;
    if (!p.images.includes(u)) setP({ ...p, images: [...p.images, u] });
    setPicked((x) => (x.includes(u) ? x : [...x, u]));
    setExtraImg("");
  }

  async function save() {
    if (!p) return;
    setBusy(true);
    setErr("");
    try {
      const r = await api<{ assets: Asset[]; errors: string[] }>(`/api/businesses/${businessId}/import-url/save`, {
        body: { url: p.url, name: p.name, price: p.price, description: p.description, images: picked, kind, analyze },
      });
      if (r.errors.length) alert("Bazı görseller indirilemedi:\n" + r.errors.join("\n"));
      onDone({ assets: r.assets, name: p.name, price: p.price });
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" style={{ width: "min(760px, 100%)" }} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ marginBottom: 14 }}>
          <h2 style={{ margin: 0 }}>Ürün linkinden ekle</h2>
          <button className="btn small" onClick={onClose}>Kapat</button>
        </div>
        <div className="row" style={{ flexWrap: "nowrap" }}>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://magaza.com/urun/..." onKeyDown={(e) => e.key === "Enter" && url.trim() && read()} autoFocus />
          <button className="btn primary" onClick={read} disabled={busy || !url.trim()}>{busy && !p ? "Okunuyor…" : "Bilgileri çek"}</button>
        </div>
        <div className="muted small" style={{ marginTop: 6 }}>Çoğu e-ticaret sitesinde çalışır (ikas, Shopify, WooCommerce, Ticimax, IdeaSoft…). Bazı pazar yerleri otomatik okumayı engelleyebilir; o durumda bilgileri elle girebilirsin.</div>
        {err && <div className="msg err" style={{ marginTop: 10 }}>{err}</div>}
        {info && <div className="msg ok" style={{ marginTop: 10 }}>{info}</div>}

        {p && (
          <div className="stack" style={{ marginTop: 14 }}>
            <div className="grid2">
              <label className="field"><span>Ürün adı</span><input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></label>
              <label className="field"><span>Fiyat</span><input value={p.price} onChange={(e) => setP({ ...p, price: e.target.value })} placeholder="Örn: 250 TL / metre" /></label>
            </div>
            <label className="field">
              <span>Kısa açıklama (yapay zekâ bu bilgiyi kullanır)</span>
              <textarea rows={3} value={p.description} onChange={(e) => setP({ ...p, description: e.target.value })} />
            </label>
            <div>
              <h3>Görseller ({picked.length} seçili)</h3>
              {p.images.length === 0 && <div className="muted small">Görsel bulunamadı. Aşağıya görsel bağlantısı ekleyebilir ya da kapatıp görseli bilgisayardan yükleyebilirsin.</div>}
              <div className="thumbs">
                {p.images.map((u) => (
                  <div key={u} className={`thumb ${picked.includes(u) ? "on" : ""}`} onClick={() => setPicked((x) => (x.includes(u) ? x.filter((y) => y !== u) : [...x, u]))} title={u}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u} alt="" referrerPolicy="no-referrer" />
                    {picked.includes(u) && <span className="tick">✓</span>}
                  </div>
                ))}
              </div>
              <div className="row" style={{ marginTop: 8, flexWrap: "nowrap" }}>
                <input value={extraImg} onChange={(e) => setExtraImg(e.target.value)} placeholder="Görsel bağlantısı ekle (https://…jpg)" />
                <button className="btn small" onClick={addImage}>Ekle</button>
              </div>
            </div>
            <div className="row">
              <label className="field" style={{ maxWidth: 200 }}>
                <span>Kütüphanede tür</span>
                <select value={kind} onChange={(e) => setKind(e.target.value as "product" | "model")}>
                  <option value="product">Ürün</option>
                  <option value="model">Model</option>
                </select>
              </label>
              <label className="check" style={{ alignSelf: "end", paddingBottom: 8 }}>
                <input type="checkbox" checked={analyze} onChange={(e) => setAnalyze(e.target.checked)} />
                Görseli yapay zekâ ile de analiz et (~0,05 sent)
              </label>
            </div>
            <div className="row">
              <button className="btn primary" onClick={save} disabled={busy || !picked.length}>{busy ? "İçe aktarılıyor…" : "Kütüphaneye ekle"}</button>
              <button className="btn" onClick={onClose}>Vazgeç</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
