"use client";
import { useEffect, useMemo, useState } from "react";
import { api } from "./api";

type ModelInfo = { id: string; name: string; price?: string; sort?: number };

/** Model id input + searchable, price-sortable list from the provider. */
export default function ModelPicker({
  providerId,
  kind,
  value,
  onChange,
}: {
  providerId: number | null;
  kind: "text" | "image";
  value: string;
  onChange: (id: string) => void;
}) {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [state, setState] = useState("");
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"name" | "cheap" | "expensive">("name");

  useEffect(() => {
    setModels([]);
    if (!providerId) {
      setState("");
      return;
    }
    setState("Model listesi yükleniyor…");
    api<ModelInfo[]>(`/api/providers/${providerId}/models?kind=${kind}`)
      .then((l) => {
        setModels(l);
        setState(`${l.length} uygun model`);
      })
      .catch((e) => setState("Liste alınamadı: " + e.message));
  }, [providerId, kind]);

  const list = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase("tr");
    const f = needle ? models.filter((m) => (m.name + " " + m.id).toLocaleLowerCase("tr").includes(needle)) : models;
    const s = [...f];
    const val = (m: ModelInfo) => (m.sort === undefined ? Number.POSITIVE_INFINITY : m.sort);
    if (sort === "cheap") s.sort((a, b) => val(a) - val(b));
    else if (sort === "expensive") s.sort((a, b) => (b.sort ?? -1) - (a.sort ?? -1));
    else s.sort((a, b) => a.name.localeCompare(b.name));
    return s;
  }, [models, q, sort]);

  const selected = models.find((m) => m.id === value);

  return (
    <div>
      <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
        <input className="mono" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Model kimliği" />
        <button className="btn small" type="button" onClick={() => setOpen(!open)} disabled={!providerId}>
          {open ? "Listeyi kapat" : "Listeden seç"}
        </button>
      </div>
      <div className="muted small" style={{ marginTop: 4 }}>
        {state}
        {selected && <> · {selected.name}{selected.price ? ` · ${selected.price}` : ""}</>}
      </div>
      {open && (
        <div className="mpick">
          <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ara: gemini, banana, flux…" autoFocus />
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} style={{ width: 190 }}>
              <option value="name">Ada göre</option>
              <option value="cheap">Ucuzdan pahalıya</option>
              <option value="expensive">Pahalıdan ucuza</option>
            </select>
          </div>
          <div className="mlist">
            {list.length === 0 && <div className="muted small" style={{ padding: 10 }}>Sonuç yok.</div>}
            {list.slice(0, 300).map((m) => (
              <button
                type="button"
                key={m.id}
                className={`mrow ${m.id === value ? "on" : ""}`}
                onClick={() => {
                  onChange(m.id);
                  setOpen(false);
                }}
              >
                <span>
                  <strong>{m.name}</strong>
                  <span className="mono muted"> {m.id}</span>
                </span>
                <span className="muted small">{m.price ?? "—"}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
