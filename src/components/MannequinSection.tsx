"use client";
import { notify } from "./Dialogs";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fileUrl } from "./api";
import type { Asset, Mannequin, Pattern, Styling } from "./types";
import { EXPRESSIONS, FRAMINGS, GAZES, normalizeUse, OUTFITS, patternCategory, POSES, PRODUCT_TYPES, useConflicts, useInfo, usesFor } from "@/lib/content";

/** Mannequin + pose, then one "Ürün ve kombin" block: product type → type-specific use, plus the rest of the outfit. */
export default function MannequinSection({
  mannequinId,
  setMannequinId,
  styling,
  setStyling,
  selectedProducts,
  onAssetChange,
  hideMannequin,
  usePatterns = true,
}: {
  mannequinId: number | null;
  setMannequinId: (id: number | null) => void;
  styling: Styling;
  setStyling: (s: Styling) => void;
  selectedProducts: Asset[];
  onAssetChange: (a: Asset) => void;
  hideMannequin?: boolean;
  /** v17: business has the pattern section turned off → no "Kalıp" use for fabrics. */
  usePatterns?: boolean;
}) {
  const [list, setList] = useState<Mannequin[]>([]);
  const [patterns, setPatterns] = useState<Pattern[]>([]);
  const [otherOpen, setOtherOpen] = useState<Record<number, boolean>>({});
  useEffect(() => {
    api<Mannequin[]>("/api/mannequins").then(setList).catch(() => {});
    api<Pattern[]>("/api/patterns").then(setPatterns).catch(() => {});
  }, []);

  const sel = (key: "pose" | "framing" | "expression" | "gaze", label: string, opts: readonly { id: string; label: string }[]) => (
    <label className="field">
      <span>{label}</span>
      <select value={styling[key] ?? "auto"} onChange={(e) => setStyling({ ...styling, [key]: e.target.value === "auto" ? undefined : e.target.value })}>
        {opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </label>
  );

  const useOf = (a: Asset) => {
    const u = normalizeUse(styling.wear?.[String(a.id)] ?? a.wear_mode);
    return !usePatterns && u === "fabric_pattern" ? "auto" : u;
  };
  const setUse = (a: Asset, v: string) => {
    const wear = { ...(styling.wear ?? {}) };
    if (v === normalizeUse(a.wear_mode)) delete wear[String(a.id)];
    else wear[String(a.id)] = v;
    setStyling({ ...styling, wear });
  };
  const patternIdOf = (a: Asset) => styling.patterns?.[String(a.id)] ?? a.default_pattern_id ?? null;
  const patternOf = (a: Asset) => (useOf(a) === "fabric_pattern" ? patterns.find((p) => p.id === patternIdOf(a)) ?? null : null);
  const setPattern = (a: Asset, id: number) => {
    const pt = { ...(styling.patterns ?? {}) };
    if (id === a.default_pattern_id) delete pt[String(a.id)];
    else pt[String(a.id)] = id;
    setStyling({ ...styling, patterns: pt });
  };
  /** Save "fabric_pattern + this pattern" as the product's default so it is preselected next time. */
  /** Undo "varsayılan yap": the fabric goes back to "Otomatik" and has no default pattern. This content keeps the current choice. */
  async function clearDefault(a: Asset) {
    const keepPattern = patternIdOf(a);
    const updated = await api<Asset>(`/api/assets/${a.id}`, { method: "PATCH", body: { wear_mode: "auto", default_pattern_id: null } });
    setStyling({
      ...styling,
      wear: { ...(styling.wear ?? {}), [String(a.id)]: "fabric_pattern" },
      patterns: keepPattern ? { ...(styling.patterns ?? {}), [String(a.id)]: keepPattern } : styling.patterns,
    });
    onAssetChange(updated);
    notify("Varsayılan kalıp kaldırıldı. Bu kumaş artık “Otomatik” başlar.", "ok");
  }

  async function makeDefault(a: Asset) {
    const pid = patternIdOf(a);
    if (!pid) return;
    let updated = await api<Asset>(`/api/assets/${a.id}`, { method: "PATCH", body: { wear_mode: "fabric_pattern", default_pattern_id: pid } });
    updated = { ...updated };
    const wear = { ...(styling.wear ?? {}) };
    const pt = { ...(styling.patterns ?? {}) };
    delete wear[String(a.id)];
    delete pt[String(a.id)];
    setStyling({ ...styling, wear, patterns: pt });
    onAssetChange(updated);
    notify("Bu kumaşın varsayılan kalıbı kaydedildi.", "ok");
  }

  async function setType(a: Asset, t: string) {
    const updated = await api<Asset>(`/api/assets/${a.id}`, { method: "PATCH", body: { product_type: t } });
    notify("Ürün tipi kaydedildi.", "ok");
    const wear = { ...(styling.wear ?? {}) };
    delete wear[String(a.id)];
    setStyling({ ...styling, wear });
    onAssetChange(updated);
  }

  const uses = selectedProducts.map(useOf);
  const slots = selectedProducts.map((a, i) => {
    const p = patternOf(a);
    return p ? patternCategory(p.category).slot : useInfo(uses[i]).slot;
  });
  const outfitHint = slots.includes("full")
    ? "Ürün tam kıyafet olduğu için yalnızca ayakkabı ve aksesuarlar için geçerli."
    : !slots.some((x) => x === "top" || x === "bottom" || x === "outer" || x === "garment")
      ? "Ürün giyilmediği için mankenin tüm kıyafetini belirler."
      : "Ürün dışında kalan kıyafetler için geçerli.";
  const slotOverride = selectedProducts.map((a) => {
    const p = patternOf(a);
    return p ? patternCategory(p.category).slot : undefined;
  });
  const conflicts = mannequinId ? useConflicts(uses, styling.pose, slotOverride) : [];

  return (
    <>
    {!hideMannequin && (
    <div className="card stack">
      <div className="row between">
        <h2 style={{ margin: 0 }}>Manken</h2>
        <Link className="btn small" href="/mankenler">Mankenleri yönet</Link>
      </div>
      {list.length === 0 ? (
        <div className="muted small">Henüz manken yok. “Mankenleri yönet”ten ekleyebilirsin.</div>
      ) : (
        <div className="mchips">
          <button type="button" className={`mchip ${!mannequinId ? "on" : ""}`} onClick={() => setMannequinId(null)}>
            <span className="ph">–</span>Manken yok
          </button>
          {list.filter((m) => m.status !== "creating" && (m.image_count ?? 1) > 0).map((m) => (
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

    </div>
    )}

    <div className="card stack">
      <div>
        <h2 style={{ margin: "0 0 12px" }}>Ürün ve kombin</h2>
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
                {a.product_type === "fabric" && usePatterns ? (
                  <div className="field">
                    <span>{mannequinId ? "Mankende kullanım" : "Kullanım (manken seçilince)"}</span>
                    <div className="seg usebtns">
                      <button
                        type="button"
                        className={useOf(a) === "fabric_pattern" ? "on" : ""}
                        disabled={!mannequinId}
                        onClick={() => {
                          setUse(a, "fabric_pattern");
                          setOtherOpen((o) => ({ ...o, [a.id]: false }));
                        }}
                      >
                        Kalıp
                      </button>
                      <button
                        type="button"
                        className={useOf(a) !== "fabric_pattern" ? "on" : ""}
                        disabled={!mannequinId}
                        onClick={() => setOtherOpen((o) => ({ ...o, [a.id]: !o[a.id] }))}
                        aria-expanded={!!otherOpen[a.id]}
                        title={useOf(a) === "auto" ? "Otomatik" : useInfo(useOf(a)).label}
                      >
                        {useOf(a) !== "fabric_pattern" ? `Diğer: ${useOf(a) === "auto" ? "Otomatik" : useInfo(useOf(a)).label}` : "Diğer"} {otherOpen[a.id] ? "▴" : "▾"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="field">
                    <span>{mannequinId ? "Mankende kullanım" : "Kullanım (manken seçilince)"}</span>
                    <select value={useOf(a)} disabled={!mannequinId || !a.product_type} onChange={(e) => setUse(a, e.target.value)}>
                      <option value="auto">Otomatik (yapay zekâ seçsin){normalizeUse(a.wear_mode) === "auto" ? " · varsayılan" : ""}</option>
                      {usesFor(a.product_type).filter((o) => usePatterns || o.id !== "fabric_pattern").map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                          {o.id === normalizeUse(a.wear_mode) ? " · varsayılan" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {mannequinId && usePatterns && a.product_type === "fabric" && otherOpen[a.id] && (
                  <div className="usedrawer">
                    {[{ id: "auto", label: "Otomatik (yapay zekâ seçsin)" }, ...usesFor("fabric").filter((u) => u.id !== "fabric_pattern")].map((o) => (
                      <button
                        type="button"
                        key={o.id}
                        className={useOf(a) === o.id ? "on" : ""}
                        onClick={() => {
                          setUse(a, o.id);
                          setOtherOpen((x) => ({ ...x, [a.id]: false }));
                        }}
                      >
                        {o.label}
                        {o.id === normalizeUse(a.wear_mode) ? <span className="muted"> · varsayılan</span> : null}
                      </button>
                    ))}
                  </div>
                )}
                {mannequinId && usePatterns && useOf(a) === "fabric_pattern" && (
                  <div className="patpick">
                    {patterns.length === 0 ? (
                      <div className="muted small">Henüz kalıp yok. <a href="/kaliplar">Kalıplar</a> sayfasından ekle.</div>
                    ) : (
                      <>
                        {patterns.map((p) => (
                          <button type="button" key={p.id} className={`pp ${patternIdOf(a) === p.id ? "on" : ""}`} onClick={() => setPattern(a, p.id)} title={p.description}>
                            <img src={fileUrl(p.file)} alt="" />
                            <span>{p.name}</span>
                          </button>
                        ))}
                        <div className="stack" style={{ gap: 4, justifyContent: "center" }}>
                          {!patternOf(a) && <span className="small" style={{ color: "#7a5300" }}>Bir kalıp seç.</span>}
                          {patternOf(a) && (a.wear_mode !== "fabric_pattern" || a.default_pattern_id !== patternIdOf(a)) && (
                            <button type="button" className="btn small" onClick={() => makeDefault(a)}>Bu kumaşın varsayılanı yap</button>
                          )}
                          {patternOf(a) && a.wear_mode === "fabric_pattern" && a.default_pattern_id === patternIdOf(a) && (
                            <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
                              <span className="muted small">✓ Varsayılan kalıp</span>
                              <button type="button" className="btn small" onClick={() => clearDefault(a)}>Varsayılanı kaldır</button>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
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
    </>
  );
}
