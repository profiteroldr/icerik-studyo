"use client";
import { ask, notify } from "./Dialogs";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, fileUrl } from "./api";
import type { Mannequin, MannequinImage } from "./types";
import { MANNEQUIN_ROLES } from "@/lib/content";

export default function MannequinEditor({ id }: { id: number }) {
  const router = useRouter();
  const [m, setM] = useState<Mannequin | null>(null);
  const [images, setImages] = useState<MannequinImage[]>([]);
  const [role, setRole] = useState("full");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api<Mannequin>(`/api/mannequins/${id}`)
      .then((r) => {
        setM(r);
        setImages(r.images ?? []);
        const used = new Set((r.images ?? []).map((i) => i.role));
        setRole(MANNEQUIN_ROLES.find((x) => !used.has(x.id))?.id ?? "other");
      })
      .catch((e) => notify(e.message, "err"));
  }, [id]);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setMsg(null);
    try {
      const form = new FormData();
      form.set("role", role);
      for (const f of Array.from(files)) form.append("files", f);
      const list = await api<MannequinImage[]>(`/api/mannequins/${id}/images`, { form });
      setImages(list);
      const used = new Set(list.map((i) => i.role));
      setRole(MANNEQUIN_ROLES.find((x) => !used.has(x.id))?.id ?? "other");
    } catch (e) {
      notify((e as Error).message, "err");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function setImgRole(img: MannequinImage, r: string) {
    await api(`/api/mannequin-images/${img.id}`, { method: "PATCH", body: { role: r } });
    notify("Görsel rolü kaydedildi.", "ok");
    setImages((l) => l.map((x) => (x.id === img.id ? { ...x, role: r } : x)));
  }
  async function removeImg(img: MannequinImage) {
    if (!(await ask("Bu görsel silinsin mi?", { danger: true }))) return;
    await api(`/api/mannequin-images/${img.id}`, { method: "DELETE" });
    notify("Görsel silindi.", "ok");
    setImages((l) => l.filter((x) => x.id !== img.id));
  }
  async function analyze() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ description: string }>(`/api/mannequins/${id}/analyze`, { method: "POST" });
      setM((x) => (x ? { ...x, description: r.description } : x));
      notify("Görünüm tanımı çıkarıldı. İstersen düzenleyip Kaydet'e bas.", "ok");
    } catch (e) {
      notify((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!m) return;
    try {
      await api(`/api/mannequins/${id}`, { method: "PUT", body: { name: m.name, description: m.description, notes: m.notes } });
      notify("Manken kaydedildi.", "ok");
    } catch (e) {
      notify((e as Error).message, "err");
    }
  }
  async function remove() {
    if (!m || !(await ask(`"${m.name}" mankeni silinsin mi? Üretilmiş içerikler arşivde kalır.`, { danger: true }))) return;
    await api(`/api/mannequins/${id}`, { method: "DELETE" });
    notify("Manken silindi.", "ok");
    router.replace("/mankenler");
  }

  if (!m) return <div className="muted">{msg?.m ?? "Yükleniyor…"}</div>;
  const missing = MANNEQUIN_ROLES.filter((r) => r.id !== "other" && !images.some((i) => i.role === r.id));

  return (
    <div style={{ maxWidth: 980 }}>
      <div className="row between" style={{ marginBottom: 16 }}>
        <h1 style={{ margin: 0 }}>{m.name}</h1>
        <div className="row">
          <button className="btn danger" onClick={remove}>Sil</button>
          <button className="btn primary" onClick={save}>Kaydet</button>
        </div>
      </div>
      {msg && <div className={`msg ${msg.t}`} style={{ marginBottom: 12 }}>{msg.m}</div>}

      <div className="card stack">
        <div className="grid2">
          <label className="field"><span>Ad</span><input value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} /></label>
          <label className="field"><span>Not (yalnızca senin için)</span><input value={m.notes} onChange={(e) => setM({ ...m, notes: e.target.value })} placeholder="Örn: erkek giyim, yazlık koleksiyon" /></label>
        </div>
      </div>

      <div className="card stack">
        <div className="row between">
          <h2 style={{ margin: 0 }}>Referans görseller ({images.length}/8)</h2>
          <div className="row" style={{ gap: 6 }}>
            <select value={role} onChange={(e) => setRole(e.target.value)} style={{ width: 200 }}>
              {MANNEQUIN_ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
            <label className="btn small primary">
              {busy ? "Yükleniyor…" : "Görsel yükle"}
              <input ref={input} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={(e) => upload(e.target.files)} disabled={busy} />
            </label>
          </div>
        </div>
        {missing.length > 0 && <div className="msg info small">Önerilen eksik görseller: {missing.map((r) => r.label).join(", ")}. Dördü birlikte kimlik tutarlılığını artırır. Üretimde en fazla 4 görsel kullanılır (önce yüz açıları, sonra tam boy).</div>}
        <div className="mimgs">
          {images.map((img) => (
            <div key={img.id} className="mimg">
              <img src={fileUrl(img.file)} alt="" />
              <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                <select value={img.role} onChange={(e) => setImgRole(img, e.target.value)}>
                  {MANNEQUIN_ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                </select>
                <button className="btn small danger" onClick={() => removeImg(img)}>Sil</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card stack">
        <div className="row between">
          <h2 style={{ margin: 0 }}>Görünüm tanımı</h2>
          <button className="btn small" onClick={analyze} disabled={busy || !images.length}>Görünümü analiz et</button>
        </div>
        <div className="muted small">Metin modeline görsel yerine bu tanım gider (daha az token). Görsel modeline ise referans görseller gider.</div>
        <textarea rows={3} value={m.description} onChange={(e) => setM({ ...m, description: e.target.value })} placeholder="Örn: Kısa, dalgalı kumral-sarı saç; ela gözler; belirgin kaşlar ve keskin çene hattı; atletik, uzun boylu yapı." />
      </div>
    </div>
  );
}
