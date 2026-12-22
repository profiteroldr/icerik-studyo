"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./api";
import { notify } from "./Dialogs";
import { MANNEQUIN_FIELDS } from "@/lib/mannequinPrompts";

/** "Manken yarat": name + Master Model Identity fields (each with "-" = let the AI decide). */
export default function MannequinCreateModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [spec, setSpec] = useState<Record<string, string>>({});
  const [extra, setExtra] = useState("");
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    try {
      const r = await api<{ id: number }>("/api/mannequins/create", { body: { name, spec: { ...spec, extra } } });
      notify("Manken oluşturuluyor. 4 görsel sırayla üretilecek; bu birkaç dakika sürebilir.", "info");
      router.push(`/mankenler/${r.id}`);
    } catch (e) {
      notify((e as Error).message, "err");
      setBusy(false);
    }
  }

  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="modal" style={{ width: "min(860px, 100%)" }}>
        <div className="row between" style={{ marginBottom: 6 }}>
          <h2 style={{ margin: 0 }}>Manken yarat</h2>
          <button className="btn small" onClick={onClose} disabled={busy}>Kapat</button>
        </div>
        <div className="muted small" style={{ marginBottom: 14 }}>
          Tamamen kurgusal, fotogerçekçi bir yetişkin manken oluşturulur. Sırayla 4 görsel üretilir: <strong>ana kimlik (tam boy)</strong> → <strong>360° vücut</strong> → <strong>yüz açıları</strong> → <strong>ifadeler</strong>. Her görsel bir öncekini referans alır. Varsayılan profilin görsel modeli kullanılır (4 görsel maliyeti). Seçmediğin alanları (“–”) yapay zekâ uyumlu şekilde kendisi belirler.
        </div>
        <label className="field">
          <span>Manken adı / Model ID</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Örn: kadin-model-2, Elif" autoFocus />
        </label>
        <div className="grid3" style={{ marginTop: 12 }}>
          {MANNEQUIN_FIELDS.map((f) => (
            <label key={f.key} className="field">
              <span>{f.label}</span>
              <select value={spec[f.key] ?? ""} onChange={(e) => setSpec({ ...spec, [f.key]: e.target.value })}>
                <option value="">–</option>
                {f.options.map((o) => (
                  <option key={o.id} value={o.id}>{o.label}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <label className="field" style={{ marginTop: 12 }}>
          <span>Ek not (isteğe bağlı, İngilizce ya da Türkçe)</span>
          <input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="Örn: sıcak, güven veren bir yüz; ince yapılı eller" />
        </label>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 16, gap: 8 }}>
          <button className="btn" onClick={() => setSpec({})} disabled={busy}>Seçimleri temizle</button>
          <button className="btn primary" onClick={create} disabled={busy || !name.trim()}>{busy ? "Başlatılıyor…" : "Mankeni yarat (4 görsel)"}</button>
        </div>
      </div>
    </div>
  );
}
