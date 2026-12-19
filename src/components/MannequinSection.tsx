"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fileUrl } from "./api";
import type { Asset, Mannequin, Styling } from "./types";
import { EXPRESSIONS, FRAMINGS, GAZES, normalizeUse, OUTFITS, POSES, PRODUCT_TYPES, useConflicts, useInfo, usesFor } from "@/lib/content";

/** Mannequin + pose, then one "Ürün ve kombin" block: product type → type-specific use, plus the rest of the outfit. */
export default function MannequinSection({
  mannequinId,
  setMannequinId,
  styling,
  setStyling,
  selectedProducts,
  onAssetChange,
}: {
  mannequinId: number | null;
  setMannequinId: (id: number | null) => void;
  styling: Styling;
  setStyling: (s: Styling) => void;
  selectedProducts: Asset[];
  onAssetChange: (a: Asset) => void;
}) {
  const [list, setList] = useState<Mannequin[]>([]);
  useEffect(() => {
    api<Mannequin[]>("/api/mannequins").then(setList).catch(() => {});
  }, []);

  const sel = (key: "pose" | "framing" | "expression" | "gaze", label: string, opts: readonly { id: string; label: string }[]) => (
    <label className="field">
      <span>{label}</span>
      <select value={styling[key] ?? "auto"} onChange={(e) => setStyling({ ...styling, [key]: e.target.value === "auto" ? undefined : e.target.value })}>
        {opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </label>
  );

  const useOf = (a: Asset) => normalizeUse(styling.wear?.[String(a.id)] ?? a.wear_mode);
  const setUse = (a: Asset, v: string) => {
    const wear = { ...(styling.wear ?? {}) };
    if (v === normalizeUse(a.wear_mode)) delete wear[String(a.id)];
    else wear[String(a.id)] = v;
    setStyling({ ...styling, wear });
  };
  async function setType(a: Asset, t: string) {
    const updated = await api<Asset>(`/api/assets/${a.id}`, { method: "PATCH", body: { product_type: t } });
    const wear = { ...(styling.wear ?? {}) };
    delete wear[String(a.id)];
    setStyling({ ...styling, wear });
    onAssetChange(updated);
  }

  const uses = selectedProducts.map(useOf);
  const slots = uses.map((u) => useInfo(u).slot);
  const outfitHint = slots.includes("full")
    ? "Ürün tam kıyafet olduğu için yalnızca ayakkabı ve aksesuarlar için geçerli."
    : !slots.some((x) => x === "top" || x === "bottom" || x === "outer" || x === "garment")
      ? "Ürün giyilmediği için mankenin tüm kıyafetini belirler."
      : "Ürün dışında kalan kıyafetler için geçerli.";
  const conflicts = mannequinId ? useConflicts(uses, styling.pose) : [];

  return (
    <div className="card stack">
      <div className="row between">
        <h2 style={{ margin: 0 }}>Manken ve kombin</h2>
        <Link className="btn small" href="/mankenler">Mankenleri yönet</Link>
      </div>
      {list.length === 0 ? (
        <div className="muted small">Henüz manken yok. “Mankenleri yönet”ten ekleyebilirsin.</div>
      ) : (
        <div className="mchips">
          <button type="button" className={`mchip ${!mannequinId ? "on" : ""}`} onClick={() => setMannequinId(null)}>
            <span className="ph">–</span>Manken yok
          </button>
          {list.map((m) => (
            <button type="button" key={m.id} className={`mchip ${mannequinId === m.id ? "on" : ""}`} onClick={() => setMannequinId(m.id)} title={m.description}>
              {m.cover ? <img src={fileUrl(m.cover)} alt="" /> : <span className="ph">{m.name.slice(0, 1)}</span>}
              {m.name}
            </button>
          ))}
        </div>
      )}
      {mannequinId && (
        <div className="grid4">
          {sel("pose", "Poz", POSES)}
          {sel("framing", "Kadraj", FRAMINGS)}
          {sel("expression", "İfade", EXPRESSIONS)}
          {sel("gaze", "Bakış", GAZES)}
        </div>
      )}

      <div>
        <h3>Ürün ve kombin</h3>
        {selectedProducts.length === 0 ? (
          <div className="muted small">Ürün görseli seçilmedi.</div>
        ) : (
          <div className="stack" style={{ gap: 8 }}>
            {selectedProducts.map((a) => (
              <div key={a.id} className="userow">
                <img src={fileUrl(a.file)} alt="" title={a.description} />
                <label className="field">
                  <span>Ürün tipi</span>
                  <select value={a.product_type ?? ""} onChange={(e) => setType(a, e.target.value)}>
                    <option value="">Belirtilmemiş</option>
                    {PRODUCT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span>{mannequinId ? "Mankende kullanım" : "Kullanım (manken seçilince)"}</span>
                  <select value={useOf(a)} disabled={!mannequinId || !a.product_type} onChange={(e) => setUse(a, e.target.value)}>
                    <option value="auto">Otomatik (yapay zekâ seçsin){normalizeUse(a.wear_mode) === "auto" ? " · varsayılan" : ""}</option>
                    {usesFor(a.product_type).map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                        {o.id === normalizeUse(a.wear_mode) ? " · varsayılan" : ""}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ))}
          </div>
        )}
        {mannequinId && (
          <label className="field" style={{ marginTop: 10, maxWidth: 420 }}>
            <span>Kombinin geri kalanı</span>
            <select value={styling.outfit ?? "styled"} onChange={(e) => setStyling({ ...styling, outfit: e.target.value })}>
              {OUTFITS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </label>
        )}
        {mannequinId && selectedProducts.length > 0 && (
          <div className="muted small" style={{ marginTop: 4 }}>{outfitHint}</div>
        )}
        {conflicts.map((c) => <div key={c} className="msg info small" style={{ marginTop: 8 }}>{c}</div>)}
        {selectedProducts.some((a) => !a.product_type) && <div className="muted small" style={{ marginTop: 6 }}>Ürün tipi seçilince kullanım seçenekleri o tipe göre listelenir; seçim ürüne kaydedilir.</div>}
      </div>
    </div>
  );
}
