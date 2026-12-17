"use client";
import { useRef, useState } from "react";
import { api, fileUrl } from "./api";
import type { Asset } from "./types";

/** Library of one asset kind: select (picker mode) or manage (delete / set default). */
export default function AssetPicker(props: {
  businessId: number;
  kind: "product" | "model" | "logo";
  assets: Asset[];
  selected?: number[];
  onToggle?: (id: number) => void;
  onUploaded: (created: Asset[]) => void;
  onDelete?: (id: number) => void;
  defaultId?: number | null;
  onSetDefault?: (id: number) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const list = props.assets.filter((a) => a.kind === props.kind);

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
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
      <div className="thumbs">
        <label className="upload">
          {busy ? "Yükleniyor…" : "+ Yükle"}
          <input ref={input} type="file" accept="image/*" multiple={props.kind !== "logo"} onChange={(e) => upload(e.target.files)} disabled={busy} />
        </label>
        {list.map((a) => {
          const on = props.selected?.includes(a.id);
          return (
            <div
              key={a.id}
              className={`thumb ${props.kind === "logo" ? "logo" : ""} ${on ? "on" : ""}`}
              onClick={() => (props.onToggle ? props.onToggle(a.id) : props.onSetDefault?.(a.id))}
              title={a.original_name}
            >
              <img src={fileUrl(a.file)} alt="" loading="lazy" />
              {on && <span className="tick">✓</span>}
              {props.defaultId === a.id && <span className="star">Varsayılan</span>}
              {props.onDelete && (
                <button
                  className="x"
                  title="Sil"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm("Bu görsel kütüphaneden silinsin mi?")) props.onDelete!(a.id);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
      </div>
      {err && <div className="msg err" style={{ marginTop: 8 }}>{err}</div>}
    </div>
  );
}
