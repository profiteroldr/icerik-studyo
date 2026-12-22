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

  const load = (keepDraft = false) =>
    api<Mannequin>(`/api/mannequins/${id}`)
      .then((r) => {
        // While polling, keep what the user is typing (name/notes/description) and refresh only status + images.
        setM((cur) => (keepDraft && cur ? { ...cur, status: r.status, step: r.step, error: r.error, description: cur.description || r.description } : r));
        setImages(r.images ?? []);
        const used = new Set((r.images ?? []).map((i) => i.role));
        setRole(MANNEQUIN_ROLES.find((x) => !used.has(x.id))?.id ?? "other");
        return r;
      })
      .catch((e) => notify(e.message, "err"));
  useEffect(() => {
    load();
  }, [id]);
  const creating = m?.status === "creating";
  useEffect(() => {
    if (!creating) return;
    const t = setInterval(async () => {
      const r = await load(true);
      if (r && r.status !== "creating") {
        if (r.status === "failed") notify(r.error || "Manken oluşturma yarım kaldı.", "err");
        else notify("Manken hazır: 4 referans görsel üretildi ve görünüm tanımı çıkarıldı.", "ok");
      }
    }, 3000);
    return () => clearInterval(t);
  }, [creating]);

  /** Regenerate sheets of a created mannequin (missing ones, or specific roles). */
  async function regenerate(roles?: string[]) {
    if (roles?.includes("full") && images.some((i) => i.role !== "full")) {
      const all = await ask("Ana kimlik değişirse diğer görseller eski kişiyi gösterir. Dört görselin hepsi yeniden üretilsin mi? (4 görsel maliyeti)", { okLabel: "Hepsini yeniden üret" });
      if (!all) return;
      roles = ["full", "turnaround", "face", "expressions"];
    }
    try {
      const r = await api<Mannequin>(`/api/mannequins/${id}/generate`, { body: { roles } });
      setM((cur) => (cur ? { ...cur, status: r.status, step: r.step, error: r.error } : r));
      notify("Görsel üretimi başladı.", "info");
    } catch (e) {
      notify((e as Error).message, "err");
    }
  }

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
      {creating && (
        <div className="msg info" style={{ marginBottom: 12 }}>
          <strong>Manken oluşturuluyor…</strong> {m.step} <span className="muted small">– sayfadan ayrılabilirsin, işlem arka planda sürer.</span>
        </div>
      )}
      {m.status === "failed" && (
        <div className="msg err row between" style={{ marginBottom: 12 }}>
          <span>Oluşturma yarım kaldı: {m.error}</span>
          {m.spec ? <button className="btn small" onClick={() => regenerate()}>Kalan görselleri üret</button> : null}
        </div>
      )}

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
        {m.spec && !creating && missing.length > 0 && m.status !== "failed" && (
          <div className="row" style={{ gap: 8 }}>
            <button className="btn small primary" onClick={() => regenerate()}>Eksik görselleri üret</button>
          </div>
        )}
        {creating && images.length < 4 && (
          <div className="muted small">Sıradaki görseller burada belirecek…</div>
        )}
        {missing.length > 0 && <div className="msg info small">Önerilen eksik görseller: {missing.map((r) => r.label).join(", ")}. Dördü birlikte kimlik tutarlılığını artırır. Üretimde en fazla 4 görsel kullanılır (önce yüz açıları, sonra tam boy).</div>}
        <div className="mimgs">
          {images.map((img) => (
            <div key={img.id} className="mimg">
              <img src={fileUrl(img.file)} alt="" />
              <select value={img.role} onChange={(e) => setImgRole(img, e.target.value)}>
                {MANNEQUIN_ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
              <div className="row" style={{ gap: 6 }}>
                {m.spec && ["full", "turnaround", "face", "expressions"].includes(img.role) ? (
                  <button className="btn small" style={{ flex: 1 }} onClick={() => regenerate([img.role])} disabled={creating} title="Bu görseli aynı tariften yeniden üret">Yeniden üret</button>
                ) : null}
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
