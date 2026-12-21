"use client";
import { ask, notify } from "./Dialogs";
import { useEffect, useRef, useState } from "react";
import { api, fileUrl } from "./api";
import type { Pattern } from "./types";
import { PATTERN_CATEGORIES } from "@/lib/content";

/** Shared garment patterns: cut/shape templates that fabrics are tailored into. */
export default function PatternLibrary() {
  const [list, setList] = useState<Pattern[]>([]);
  const [edit, setEdit] = useState<Pattern | null>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const load = () => api<Pattern[]>("/api/patterns").then(setList).catch((e) => notify(e.message, "err"));
  useEffect(() => {
    load();
  }, []);

  async function act(kind: string, fn: () => Promise<void>, ok?: string) {
    setBusy(kind);
    setMsg(null);
    try {
      await fn();
      if (ok) notify(ok, "ok");
    } catch (e) {
      notify((e as Error).message, "err");
    } finally {
      setBusy("");
    }
  }

  const upload = (files: FileList | null) =>
    files?.length &&
    act("upload", async () => {
      const form = new FormData();
      for (const f of Array.from(files)) form.append("files", f);
      try {
        const created = await api<Pattern[]>("/api/patterns", { form });
        await load();
        if (created.length === 1) setEdit(created[0]);
      } finally {
        if (input.current) input.current.value = "";
      }
    }, "Kalıp eklendi. Adını ve türünü kontrol et, “Kesimi analiz et” ile kısa tanım çıkar.");

  const save = () =>
    edit &&
    act("save", async () => {
      const p = await api<Pattern>(`/api/patterns/${edit.id}`, { method: "PUT", body: { name: edit.name, category: edit.category, description: edit.description } });
      setEdit(p);
      await load();
    }, "Kalıp kaydedildi.");

  const analyze = () =>
    edit &&
    act("analyze", async () => {
      const p = await api<Pattern>(`/api/patterns/${edit.id}/analyze`, { method: "POST" });
      setEdit(p);
      await load();
    }, "Kesim tanımı çıkarıldı.");

  const remove = async (p: Pattern) =>
    (await ask(`"${p.name}" kalıbı silinsin mi?${p.default_for ? ` ${p.default_for} ürünün varsayılan kalıbı kaldırılacak.` : ""}`, { danger: true })) &&
    act("delete", async () => {
      await api(`/api/patterns/${p.id}`, { method: "DELETE" });
      if (edit?.id === p.id) setEdit(null);
      await load();
    }, "Kalıp silindi.");

  const groups = PATTERN_CATEGORIES.map((c) => ({ c, items: list.filter((p) => p.category === c.id) })).filter((g) => g.items.length);

  return (
    <div style={{ maxWidth: 1100 }}>
      <div className="row between" style={{ marginBottom: 12 }}>
        <h1 style={{ margin: 0 }}>Kalıplar</h1>
        <label className="btn primary">
          {busy === "upload" ? "Yükleniyor…" : "+ Kalıp yükle"}
          <input ref={input} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={(e) => upload(e.target.files)} disabled={!!busy} />
        </label>
      </div>
      <div className="muted small" style={{ marginBottom: 16 }}>
        Kalıplar tüm işletmelerde ortaktır. Bir kumaşı mankende kıyafet olarak göstermek için kullanılır: kalıptan yalnızca kesim ve biçim alınır, renk ve desen kumaştan gelir. Ürün görsellerindeki bir kıyafeti, işletme kütüphanesinde “Kalıba dönüştür” ile buraya taşıyabilirsin.
      </div>
      {msg && <div className={`msg ${msg.t}`} style={{ marginBottom: 12 }}>{msg.m}</div>}

      {edit && (
        <div className="card stack">
          <div className="row" style={{ gap: 16, alignItems: "flex-start" }}>
            <img src={fileUrl(edit.file)} alt="" style={{ width: 160, height: 200, objectFit: "contain", background: "#fafbfc", borderRadius: 8, border: "1px solid var(--line)" }} />
            <div className="stack" style={{ flex: 1 }}>
              <div className="grid2">
                <label className="field"><span>Ad</span><input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></label>
                <label className="field">
                  <span>Tür</span>
                  <select value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>
                    {PATTERN_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                </label>
              </div>
              <label className="field">
                <span>Kesim tanımı (renk/desen yazma)</span>
                <textarea rows={2} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} placeholder="Örn: Yüksek bel, midi boy, pileli A kesim etek; bel bandı düz." />
              </label>
              <div className="row">
                <button className="btn primary small" onClick={save} disabled={!!busy}>Kaydet</button>
                <button className="btn small" onClick={analyze} disabled={!!busy}>{busy === "analyze" ? "Analiz ediliyor…" : "Kesimi analiz et"}</button>
                <button className="btn small" onClick={() => setEdit(null)}>Kapat</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {list.length === 0 && <div className="card muted">Henüz kalıp yok. Etek, elbise, gömlek gibi kıyafet görsellerini yükle.</div>}
      {groups.map(({ c, items }) => (
        <div key={c.id} style={{ marginBottom: 18 }}>
          <h3>{c.label}</h3>
          <div className="exgrid">
            {items.map((p) => (
              <div key={p.id} className={`exitem ${edit?.id === p.id ? "sel" : ""}`}>
                <img src={fileUrl(p.file)} alt="" onClick={() => setEdit(p)} style={{ cursor: "pointer", objectFit: "contain" }} />
                <strong className="small">{p.name}</strong>
                <div className="muted small" style={{ minHeight: 30 }}>{p.description || "Kesim tanımı yok"}</div>
                <div className="row between">
                  <button className="btn small" onClick={() => setEdit(p)}>Düzenle</button>
                  <button className="btn small danger" onClick={() => remove(p)} disabled={!!busy}>Sil</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
