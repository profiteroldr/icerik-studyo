"use client";
import { ask, notify } from "./Dialogs";
import { useEffect, useRef, useState } from "react";
import { api, fileUrl } from "./api";
import type { Asset } from "./types";
import { PRODUCT_TYPES, usesFor } from "@/lib/content";

/**
 * Library of one asset kind.
 * Picker mode (onToggle): click selects. Manage mode: click opens the description editor (logos: sets default).
 */
export default function AssetPicker(props: {
  businessId: number;
  kind: "product" | "logo" | "style";
  assets: Asset[];
  selected?: number[];
  onToggle?: (id: number) => void;
  onUploaded: (created: Asset[]) => void;
  onDelete?: (id: number) => void;
  defaultId?: number | null;
  onSetDefault?: (id: number) => void;
  onAssetsChange?: (assets: Asset[]) => void;
  /** v17: business sections – without a mannequin the product gets a sector category instead of a garment type. */
  useMannequin?: boolean;
  usePatterns?: boolean;
  categories?: string[];
}) {
  const useMannequin = props.useMannequin ?? true;
  const usePatterns = (props.usePatterns ?? true) && useMannequin;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [desc, setDesc] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const list = props.assets.filter((a) => a.kind === props.kind);
  const pending = list.some((a) => a.analysis_status === "pending");
  const { onAssetsChange, businessId } = props;

  // While analyses are running, refresh the library every few seconds.
  useEffect(() => {
    if (!pending || !onAssetsChange) return;
    const t = setTimeout(async () => {
      const b = await api<{ assets: Asset[] }>(`/api/businesses/${businessId}`).catch(() => null);
      if (b) onAssetsChange(b.assets);
    }, 3000);
    return () => clearTimeout(t);
  }, [pending, onAssetsChange, businessId, props.assets]);

  const current = list.find((a) => a.id === editing) ?? null;
  useEffect(() => {
    if (current) setDesc(current.description);
  }, [current?.id, current?.description]); // eslint-disable-line react-hooks/exhaustive-deps

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setErr("");
    try {
      const form = new FormData();
      form.set("kind", props.kind);
      for (const f of Array.from(files)) form.append("files", f);
      const created = await api<Asset[]>(`/api/businesses/${props.businessId}/assets`, { form });
      props.onUploaded(created);
      notify(created.length > 1 ? `${created.length} görsel yüklendi.` : "Görsel yüklendi.", "ok");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function saveDesc() {
    if (!current) return;
    try {
      const a = await api<Asset>(`/api/assets/${current.id}`, { method: "PATCH", body: { description: desc } });
      props.onAssetsChange?.(props.assets.map((x) => (x.id === a.id ? a : x)));
      setEditing(null);
      notify("Görsel tanımı kaydedildi.", "ok");
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function reanalyze() {
    if (!current) return;
    try {
      await api(`/api/assets/${current.id}/analyze`, { method: "POST" });
      props.onAssetsChange?.(props.assets.map((x) => (x.id === current.id ? { ...x, analysis_status: "pending" } : x)));
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  function click(a: Asset) {
    if (props.onToggle) return props.onToggle(a.id);
    if (props.kind === "logo") return props.onSetDefault?.(a.id);
    if (props.kind === "style") return;
    setEditing(editing === a.id ? null : a.id);
  }

  return (
    <div>
      <div className="thumbs">
        <label className="upload">
          {busy ? "Yükleniyor…" : "+ Yükle"}
          <input ref={input} type="file" accept="image/*" multiple={props.kind !== "logo"} onChange={(e) => upload(e.target.files)} disabled={busy} />
        </label>
        {list.map((a) => {
          const on = props.selected?.includes(a.id) || editing === a.id;
          return (
            <div
              key={a.id}
              className={`thumb ${props.kind === "logo" ? "logo" : ""} ${on ? "on" : ""}`}
              onClick={() => click(a)}
              title={[a.warning && `⚠ ${a.warning}`, a.description || a.original_name].filter(Boolean).join("\n")}
            >
              <img src={fileUrl(a.file)} alt="" loading="lazy" />
              {props.selected?.includes(a.id) && <span className="tick">✓</span>}
              {a.analysis_status === "pending" && <span className="state">Analiz…</span>}
              {a.analysis_status === "failed" && <span className="state">Tanım yok</span>}
              {a.warning && a.analysis_status !== "pending" && <span className="warnmark" title={a.warning}>⚠</span>}
              {props.defaultId === a.id && <span className="star">Varsayılan</span>}
              {props.onDelete && (
                <button
                  className="x"
                  title="Sil"
                  onClick={async (e) => {
                    e.stopPropagation();
                    if (await ask("Bu görsel kütüphaneden silinsin mi?", { danger: true })) props.onDelete!(a.id);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
      </div>
      {current && (
        <div className="asset-edit">
          <img src={fileUrl(current.file)} alt="" />
          <div className="stack" style={{ gap: 0 }}>
            {current.warning && <div className="msg info" style={{ marginBottom: 8 }}>⚠ {current.warning} – daha iyi sonuç için daha net/büyük bir fotoğraf yüklemeyi düşün.</div>}
            <label className="field">
              <span>Yapay zekânın kullanacağı tanım</span>
              <textarea
                rows={3}
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder={current.analysis_status === "pending" ? "Analiz ediliyor…" : "Örn: bej keten kumaş, mat doku, ince dokuma"}
              />
            </label>
            {current.kind === "product" && !useMannequin && (
              <label className="field" style={{ marginTop: 8 }}>
                <span>Ürün kategorisi</span>
                <select
                  value={current.category ?? ""}
                  onChange={async (e) => {
                    const a = await api<Asset>(`/api/assets/${current.id}`, { method: "PATCH", body: { category: e.target.value } });
                    props.onAssetsChange?.(props.assets.map((x) => (x.id === a.id ? a : x)));
                    notify("Ürün kategorisi kaydedildi.", "ok");
                  }}
                >
                  <option value="">Belirtilmemiş</option>
                  {[...new Set([...(props.categories ?? []), ...(current.category ? [current.category] : [])])].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {!(props.categories ?? []).length && (
                  <span className="muted small" style={{ fontWeight: 400, marginTop: 4 }}>Bu sektörde kategori tanımlı değil; Ayarlar → Sektörler'den ekleyebilirsin.</span>
                )}
              </label>
            )}
            {current.kind === "product" && useMannequin && (
              <div className="grid2" style={{ marginTop: 8 }}>
                <label className="field">
                  <span>Ürün tipi</span>
                  <select
                    value={current.product_type ?? ""}
                    onChange={async (e) => {
                      const a = await api<Asset>(`/api/assets/${current.id}`, { method: "PATCH", body: { product_type: e.target.value } });
                      props.onAssetsChange?.(props.assets.map((x) => (x.id === a.id ? a : x)));
                      notify("Ürün tipi kaydedildi.", "ok");
                    }}
                  >
                    <option value="">Belirtilmemiş</option>
                    {PRODUCT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span>Mankende kullanım (varsayılan)</span>
                  <select
                    value={current.wear_mode ?? "auto"}
                    disabled={!current.product_type}
                    onChange={async (e) => {
                      const a = await api<Asset>(`/api/assets/${current.id}`, { method: "PATCH", body: { wear_mode: e.target.value } });
                      props.onAssetsChange?.(props.assets.map((x) => (x.id === a.id ? a : x)));
                      notify("Varsayılan kullanım kaydedildi.", "ok");
                    }}
                  >
                    <option value="auto">Otomatik (yapay zekâ seçsin)</option>
                    {usesFor(current.product_type).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </select>
                </label>
              </div>
            )}
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn small primary" onClick={saveDesc}>Kaydet</button>
              <button className="btn small" onClick={reanalyze} disabled={current.analysis_status === "pending"}>Yeniden analiz et</button>
              {current.kind === "product" && usePatterns && current.product_type !== "fabric" && (
                <button
                  className="btn small"
                  title="Bu görseli ortak Kalıplar kütüphanesine taşır (ürünlerden kalkar)"
                  onClick={async () => {
                    if (!(await ask("Bu görsel ürünlerden kaldırılıp Kalıplar'a taşınsın mı? Kumaşları bu kesimle gösterebilirsin.", { okLabel: "Kalıba dönüştür" }))) return;
                    await api(`/api/assets/${current.id}/to-pattern`, { method: "POST" });
                    notify("Görsel Kalıplar'a taşındı.", "ok");
                    props.onAssetsChange?.(props.assets.filter((x) => x.id !== current.id));
                    setEditing(null);
                  }}
                >
                  Kalıba dönüştür
                </button>
              )}
              <button className="btn small" onClick={() => setEditing(null)}>Kapat</button>
            </div>
          </div>
        </div>
      )}
      {err && <div className="msg err" style={{ marginTop: 8 }}>{err}</div>}
    </div>
  );
}
