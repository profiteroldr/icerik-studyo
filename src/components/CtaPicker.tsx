"use client";
import { useState } from "react";
import { CTA_PRESETS } from "@/lib/content";

/**
 * Button (CTA) text: ready options or "Diğer" for your own text.
 * value: with `auto`, "" = AI decides and "-" = no button; without `auto`, "" = no button.
 */
export default function CtaPicker({ value, onChange, auto = false }: { value: string; onChange: (v: string) => void; auto?: boolean }) {
  const none = auto ? "-" : "";
  const known = value === none || (auto && value === "") || (CTA_PRESETS as readonly string[]).includes(value);
  const [other, setOther] = useState(!known);
  const sel = other ? "__other" : auto && value === "" ? "__ai" : value === none ? "__none" : value;
  return (
    <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
      <select
        value={sel}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "__other") {
            setOther(true);
            if (!known || value === none || value === "") onChange("");
            return;
          }
          setOther(false);
          onChange(v === "__ai" ? "" : v === "__none" ? none : v);
        }}
        style={{ flex: other ? "0 0 46%" : 1 }}
      >
        {auto && <option value="__ai">Yapay zekâ seçsin</option>}
        {CTA_PRESETS.map((c) => <option key={c} value={c}>{c}</option>)}
        <option value="__none">Buton olmasın</option>
        <option value="__other">Diğer (kendim yazayım)…</option>
      </select>
      {other && (
        <input value={value === none ? "" : value} maxLength={40} placeholder="Buton yazısı, örn: Kataloğu İste" onChange={(e) => onChange(e.target.value)} style={{ flex: 1 }} autoFocus />
      )}
    </div>
  );
}
