"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fileUrl } from "./api";
import type { Asset, Mannequin, Styling } from "./types";
import { EXPRESSIONS, FRAMINGS, GAZES, OUTFITS, POSES, WEAR_MODES } from "@/lib/content";

/** Mannequin picker + pose/framing/expression/gaze/outfit + per-product wear mode. */
export default function MannequinSection({
  mannequinId,
  setMannequinId,
  styling,
  setStyling,
  selectedProducts,
}: {
  mannequinId: number | null;
  setMannequinId: (id: number | null) => void;
  styling: Styling;
  setStyling: (s: Styling) => void;
  selectedProducts: Asset[];
}) {
  const [list, setList] = useState<Mannequin[]>([]);
  useEffect(() => {
    api<Mannequin[]>("/api/mannequins").then(setList).catch(() => {});
  }, []);

  const sel = (key: keyof Styling, label: string, opts: readonly { id: string; label: string }[], def = "auto") => (
    <label className="field">
      <span>{label}</span>
      <select value={(styling[key] as string) ?? def} onChange={(e) => setStyling({ ...styling, [key]: e.target.value === "auto" ? undefined : e.target.value })}>
        {opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </label>
  );

  return (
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
          {list.map((m) => (
            <button type="button" key={m.id} className={`mchip ${mannequinId === m.id ? "on" : ""}`} onClick={() => setMannequinId(m.id)} title={m.description}>
              {m.cover ? <img src={fileUrl(m.cover)} alt="" /> : <span className="ph">{m.name.slice(0, 1)}</span>}
              {m.name}
            </button>
          ))}
        </div>
      )}
      {mannequinId && (
        <>
          <div className="grid3">
            {sel("pose", "Poz", POSES)}
            {sel("framing", "Kadraj", FRAMINGS)}
            {sel("expression", "İfade", EXPRESSIONS)}
            {sel("gaze", "Bakış", GAZES)}
            {sel("outfit", "Diğer kıyafetler", OUTFITS, "styled")}
          </div>
          {(styling.pose === "hands_pockets" || styling.pose === "arms_crossed") &&
            selectedProducts.some((a) => ["hold", "bag"].includes(styling.wear?.[String(a.id)] ?? a.wear_mode ?? "")) && (
              <div className="msg info small">Seçilen poz, ürünü elde tutmakla çelişiyor; sistem ürünü göstermeye öncelik verip pozu uyarlayacak.</div>
            )}
          <div>
            <h3>Ürünlerin mankende kullanımı</h3>
            {selectedProducts.length === 0 ? (
              <div className="muted small">Ürün görseli seçilmedi; manken tek başına ya da modelin kendi kıyafetleriyle yer alır.</div>
            ) : (
              <div className="stack" style={{ gap: 8 }}>
                {selectedProducts.map((a) => {
                  const v = styling.wear?.[String(a.id)] ?? a.wear_mode ?? "auto";
                  return (
                    <div key={a.id} className="wearrow">
                      <img src={fileUrl(a.file)} alt="" />
                      <select
                        value={v}
                        onChange={(e) => setStyling({ ...styling, wear: { ...(styling.wear ?? {}), [String(a.id)]: e.target.value } })}
                        title={a.description}
                      >
                        {WEAR_MODES.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.label}
                            {o.id === (a.wear_mode ?? "auto") ? " (ürünün varsayılanı)" : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
