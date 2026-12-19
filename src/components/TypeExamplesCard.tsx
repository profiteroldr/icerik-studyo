"use client";
import { useEffect, useRef, useState } from "react";
import { api, fileUrl } from "./api";
import type { TypeData, TypeGuide } from "./types";
import { COMPOSITIONS, CONTENT_TYPES, TEXT_POSITIONS, TYPE_EXAMPLE_MAX } from "@/lib/content";

/** Per-business example posts for each content type + the guide derived from them. */
export default function TypeExamplesCard({ businessId }: { businessId: number }) {
  const [data, setData] = useState<TypeData>({ examples: [], guides: [] });
  const [type, setType] = useState<string>(CONTENT_TYPES[0].id);
  const [draft, setDraft] = useState<{ guide: string; text_position: string; composition: string }>({ guide: "", text_position: "", composition: "" });
  const [busy, setBusy] = useState<"" | "upload" | "analyze" | "save">("");
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api<TypeData>(`/api/businesses/${businessId}/type-examples`).then(setData).catch(() => {});
  }, [businessId]);

  const guide: TypeGuide | undefined = data.guides.find((g) => g.content_type === type);
  const examples = data.examples.filter((e) => e.content_type === type);
  useEffect(() => {
    setDraft({ guide: guide?.guide ?? "", text_position: guide?.text_position ?? "", composition: guide?.composition ?? "" });
  }, [guide?.guide, guide?.text_position, guide?.composition, type]);
  const stale = !!guide && guide.example_count > 0 && guide.example_count !== examples.length;
  const dirty = draft.guide !== (guide?.guide ?? "") || draft.text_position !== (guide?.text_position ?? "") || draft.composition !== (guide?.composition ?? "");

  async function run<T>(kind: typeof busy, fn: () => Promise<T>, ok?: string) {
    setBusy(kind);
    setMsg(null);
    try {
      await fn();
      if (ok) setMsg({ t: "ok", m: ok });
    } catch (e) {
      setMsg({ t: "err", m: (e as Error).message });
    } finally {
      setBusy("");
    }
  }

  const upload = (files: FileList | null) =>
    files?.length &&
    run("upload", async () => {
      const form = new FormData();
      form.set("content_type", type);
      for (const f of Array.from(files)) form.append("files", f);
      try {
        setData(await api<TypeData>(`/api/businesses/${businessId}/type-examples`, { form }));
      } finally {
        if (input.current) input.current.value = "";
      }
    }, "Örnekler yüklendi. Rehberi oluşturmak için “Analiz et”e bas.");

  const analyze = () =>
    run("analyze", async () => {
      setData(await api<TypeData>(`/api/businesses/${businessId}/type-examples/analyze`, { body: { content_type: type } }));
    }, "Rehber oluşturuldu. İstersen düzenleyip kaydedebilirsin.");

  const save = () =>
    run("save", async () => {
      setData(await api<TypeData>(`/api/businesses/${businessId}/type-examples`, { method: "PUT", body: { content_type: type, ...draft } }));
    }, "Rehber kaydedildi.");

  const remove = (exId: number) =>
    run("save", async () => {
      await api(`/api/type-examples/${exId}`, { method: "DELETE" });
      setData((d) => ({ ...d, examples: d.examples.filter((e) => e.id !== exId) }));
    });

  return (
    <div className="card stack">
      <h2 style={{ margin: 0 }}>İçerik türü örnekleri</h2>
      <div className="muted small">
        Her içerik türü için bu işletmede beğendiğin örnek paylaşımları yükle (en fazla {TYPE_EXAMPLE_MAX}). “Analiz et” örnekleri bir kez inceler ve bu tür için bir rehber yazar; rehber her üretimde plana kısa metin olarak eklenir, örneklerden biri de görsel modeline düzen referansı olarak gider.
      </div>
      <div className="seg">
        {CONTENT_TYPES.map((c) => {
          const n = data.examples.filter((e) => e.content_type === c.id).length;
          const g = data.guides.some((x) => x.content_type === c.id && x.guide.trim());
          return (
            <button key={c.id} className={type === c.id ? "on" : ""} onClick={() => { setType(c.id); setMsg(null); }}>
              {c.label}
              {(n > 0 || g) && <span className="pill">{n}{g ? " ✓" : ""}</span>}
            </button>
          );
        })}
      </div>
      {msg && <div className={`msg ${msg.t}`}>{msg.m}</div>}

      <div className="exgrid">
        {examples.map((e, i) => (
          <div key={e.id} className="exitem">
            <img src={fileUrl(e.file)} alt="" />
            <div className="row between">
              <span className="small muted">Örnek {i + 1}</span>
              <button className="btn small danger" onClick={() => remove(e.id)} disabled={!!busy}>Sil</button>
            </div>
          </div>
        ))}
        {examples.length < TYPE_EXAMPLE_MAX && (
          <label className="exadd">
            {busy === "upload" ? "Yükleniyor…" : "+ Örnek yükle"}
            <input ref={input} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={(e) => upload(e.target.files)} disabled={!!busy} />
          </label>
        )}
      </div>

      <div className="row between">
        <h3 style={{ margin: 0 }}>Bu tür için rehber</h3>
        <button className="btn small" onClick={analyze} disabled={!!busy || !examples.length}>
          {busy === "analyze" ? "Analiz ediliyor…" : guide?.guide ? "Yeniden analiz et" : "Analiz et"}
        </button>
      </div>
      {stale && <div className="msg info small">Örnekler rehber oluşturulduktan sonra değişti ({guide!.example_count} → {examples.length}). Güncel olması için yeniden analiz et.</div>}
      <textarea
        rows={4}
        value={draft.guide}
        onChange={(e) => setDraft({ ...draft, guide: e.target.value })}
        placeholder="Örn: Ürün ortada, üstte kısa (3–4 kelime) iddialı başlık; açık bej düz fon, yumuşak gölge; köşede kırmızı indirim rozeti; sade ve premium."
      />
      <div className="grid2">
        <label className="field">
          <span>Önerilen yazı konumu</span>
          <select value={draft.text_position} onChange={(e) => setDraft({ ...draft, text_position: e.target.value })}>
            <option value="">Öneri yok</option>
            {TEXT_POSITIONS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Önerilen düzen</span>
          <select value={draft.composition} onChange={(e) => setDraft({ ...draft, composition: e.target.value })}>
            <option value="">Öneri yok</option>
            {COMPOSITIONS.filter((c) => c.id !== "auto").map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
      </div>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button className="btn primary small" onClick={save} disabled={!!busy || !dirty}>Rehberi kaydet</button>
      </div>
    </div>
  );
}
