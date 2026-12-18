"use client";
import type { Extras } from "./types";
import { RIBBONS } from "@/lib/content";

/** Inputs for system-stamped elements: price tag, discount badge, corner ribbon, frame. */
export default function ExtrasFields({ value, onChange }: { value: Extras; onChange: (v: Extras) => void }) {
  return (
    <div className="grid2">
      <label className="field">
        <span>Fiyat etiketi</span>
        <input value={value.price ?? ""} onChange={(e) => onChange({ ...value, price: e.target.value })} placeholder="Örn: 250 TL / metre" maxLength={28} />
      </label>
      <label className="field">
        <span>İndirim rozeti</span>
        <input value={value.discount ?? ""} onChange={(e) => onChange({ ...value, discount: e.target.value })} placeholder="Örn: %30" maxLength={12} />
      </label>
      <label className="field">
        <span>Köşe bandı</span>
        <input list="ribbons" value={value.ribbon ?? ""} onChange={(e) => onChange({ ...value, ribbon: e.target.value })} placeholder="Seç veya yaz: YENİ, SINIRLI STOK…" maxLength={22} />
        <datalist id="ribbons">{RIBBONS.filter(Boolean).map((r) => <option key={r} value={r} />)}</datalist>
      </label>
      <label className="check" style={{ alignSelf: "end", paddingBottom: 8 }}>
        <input type="checkbox" checked={!!value.frame} onChange={(e) => onChange({ ...value, frame: e.target.checked })} />
        İnce çerçeve (marka rengi)
      </label>
    </div>
  );
}
