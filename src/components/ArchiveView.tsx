"use client";
import { ask, notify } from "./Dialogs";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, fileUrl, fmtDate, money } from "./api";
import JobResult from "./JobResult";
import type { Business, Format, Job, Mannequin } from "./types";
import { CONTENT_GROUPS, contentTypeDisplay } from "@/lib/content";

const PAGE = 48;

export default function ArchiveView() {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [bid, setBid] = useState<string>("");
  const [q, setQ] = useState("");
  const [qDebounced, setQDebounced] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setQDebounced(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const [f, setF] = useState({ type: "", format_id: "", mannequin_id: "", rating: "", status: "", period: "", kind: "" });
  const [showFilters, setShowFilters] = useState(false);
  const [formats, setFormats] = useState<Format[]>([]);
  const [mannequins, setMannequins] = useState<Mannequin[]>([]);
  const activeFilters = Object.values(f).filter(Boolean).length;
  useEffect(() => {
    setF((x) => (x.format_id ? { ...x, format_id: "" } : x));
    if (!bid) return setFormats([]);
    api<Format[]>(`/api/businesses/${bid}/formats`).then(setFormats).catch(() => setFormats([]));
  }, [bid]);
  const [items, setItems] = useState<Job[]>([]);
  const [total, setTotal] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const [stats, setStats] = useState<{
    month: { n: number; cost: number };
    total: { n: number; cost: number };
    byProfile: { name: string; n: number; cost: number }[];
  } | null>(null);
  const [err, setErr] = useState("");
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState<number[]>([]);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // A size version opened from inside the viewer isn't in the grid: keep arrows relative to the last grid item.
  const lastIdx = useRef(-1);
  const foundIdx = open ? items.findIndex((j) => j.id === open) : -1;
  if (foundIdx >= 0) lastIdx.current = foundIdx;
  const openIdx = foundIdx >= 0 ? foundIdx : open ? lastIdx.current : -1;
  /** Move to the previous/next content in the archive order (loads the next page at the end). */
  async function go(dir: -1 | 1) {
    if (openIdx < 0) return;
    const next = openIdx + dir;
    if (next < 0) return;
    if (next < items.length) return setOpen(items[next].id);
    if (items.length < total) {
      const more = await load(items.length);
      const id = more?.[0]?.id;
      if (id) setOpen(id);
    }
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (document.querySelector(".modal.dialog")) return; // an in-app confirm is open
      if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "Escape") setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  async function bulkDelete(ids: number[]) {
    if (!(await ask(`${ids.length} içerik kalıcı olarak silinsin mi? Bu işlem geri alınamaz.`, { danger: true }))) return;
    setDeleting(true);
    try {
      const r = await api<{ deleted: number; skipped: number }>("/api/jobs/bulk-delete", { body: { ids } });
      notify(r.skipped ? `${r.deleted} içerik silindi. Üretimi süren ${r.skipped} içerik atlandı.` : `${r.deleted} içerik silindi.`, r.skipped ? "info" : "ok");
      setSel([]);
      setSelecting(false);
      load(0);
      api<typeof stats>("/api/stats").then(setStats).catch(() => {});
    } catch (e) {
      notify((e as Error).message, "err");
    } finally {
      setDeleting(false);
    }
  }

  async function exportZip(ids: number[]) {
    setExporting(true);
    try {
      const res = await fetch("/api/export", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error || "İndirme başarısız.");
      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "icerikler.zip";
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      notify((e as Error).message, "err");
    } finally {
      setExporting(false);
    }
  }

  const load = useCallback(
    async (offset = 0) => {
      try {
        const q = new URLSearchParams({ limit: String(PAGE), offset: String(offset) });
        if (bid) q.set("business_id", bid);
        if (qDebounced) q.set("q", qDebounced);
        for (const [k, v] of Object.entries(f)) if (v) q.set(k, v);
        const r = await api<{ total: number; items: Job[] }>(`/api/jobs?${q}`);
        setTotal(r.total);
        setItems((prev) => (offset ? [...prev, ...r.items] : r.items));
        return r.items;
      } catch (e) {
        setErr((e as Error).message);
        return [] as Job[];
      }
    },
    [bid, qDebounced, f]
  );

  useEffect(() => {
    api<Business[]>("/api/businesses").then(setBusinesses).catch(() => {});
    api<typeof stats>("/api/stats").then(setStats).catch(() => {});
    api<Mannequin[]>("/api/mannequins").then(setMannequins).catch(() => {});
  }, []);
  useEffect(() => {
    load(0);
  }, [load]);

  // refresh tiles that are still running
  useEffect(() => {
    if (!items.some((j) => j.status === "queued" || j.status === "running")) return;
    const t = setTimeout(() => load(0), 4000);
    return () => clearTimeout(t);
  }, [items, load]);

  const selDone = sel.filter((id) => items.find((j) => j.id === id)?.status === "done");

  return (
    <div>
      <div className="row between" style={{ marginBottom: 20 }}>
        <h1 style={{ margin: 0 }}>Arşiv</h1>
        {stats && (
          <div className="muted small">
            Bu ay: {stats.month.n} içerik · {money(stats.month.cost)} &nbsp;|&nbsp; Toplam: {stats.total.n} içerik · {money(stats.total.cost)} (görsel analizleri dahil)
          </div>
        )}
      </div>
      {stats && stats.byProfile.length > 0 && (
        <div className="row small" style={{ marginBottom: 14, gap: 8 }}>
          <span className="muted">Bu ay profil bazında:</span>
          {stats.byProfile.map((p) => (
            <span key={p.name} className="badge">
              {p.name}: {p.n} içerik · {money(p.cost)}
            </span>
          ))}
        </div>
      )}
      <div className="row" style={{ marginBottom: 16 }}>
        <select value={bid} onChange={(e) => setBid(e.target.value)} style={{ maxWidth: 300 }}>
          <option value="">Tüm işletmeler</option>
          {businesses.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ara: başlık, açıklama, not…" style={{ maxWidth: 300 }} />
        <button className={`btn small ${activeFilters ? "primary" : ""}`} onClick={() => setShowFilters((x) => !x)}>
          Filtreler{activeFilters ? ` (${activeFilters})` : ""} {showFilters ? "▴" : "▾"}
        </button>
        <span className="muted small">{total} kayıt</span>
        <div className="row" style={{ marginLeft: "auto", gap: 6 }}>
          {selecting ? (
            <>
              <button className="btn small" onClick={() => setSel(items.filter((j) => j.status !== "queued" && j.status !== "running").map((j) => j.id))}>Görünenlerin tümü</button>
              <button className="btn small" onClick={() => setSel([])}>Temizle</button>
              <button className="btn small primary" disabled={!selDone.length || exporting} onClick={() => exportZip(selDone)}>
                {exporting ? "Hazırlanıyor…" : `Seçilenleri indir (${selDone.length})`}
              </button>
              <button className="btn small danger" disabled={!sel.length || deleting} onClick={() => bulkDelete(sel)}>
                {deleting ? "Siliniyor…" : `Seçilenleri sil (${sel.length})`}
              </button>
              <button className="btn small" onClick={() => { setSelecting(false); setSel([]); }}>Vazgeç</button>
            </>
          ) : (
            <button className="btn small" onClick={() => setSelecting(true)}>Toplu seç</button>
          )}
        </div>
      </div>
      {showFilters && (
        <div className="card filters" style={{ marginBottom: 16, padding: 14 }}>
          <label className="field">
            <span>İçerik amacı</span>
            <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
              <option value="">Tümü</option>
              {CONTENT_GROUPS.map((g) => (
                <optgroup key={g.id} label={g.label}>
                  <option value={`g:${g.id}`}>{g.label} (tümü)</option>
                  {g.subs.length > 1 && g.subs.map((x) => <option key={x.type} value={x.type}>{contentTypeDisplay(x.type)}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Format</span>
            <select value={f.format_id} onChange={(e) => setF({ ...f, format_id: e.target.value })} disabled={!bid}>
              <option value="">{bid ? "Tümü" : "Önce işletme seç"}</option>
              {formats.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Manken</span>
            <select value={f.mannequin_id} onChange={(e) => setF({ ...f, mannequin_id: e.target.value })}>
              <option value="">Tümü</option>
              <option value="none">Mankensiz</option>
              {mannequins.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Değerlendirme</span>
            <select value={f.rating} onChange={(e) => setF({ ...f, rating: e.target.value })}>
              <option value="">Tümü</option>
              <option value="liked">👍 Beğenilenler</option>
              <option value="disliked">👎 Beğenilmeyenler</option>
              <option value="none">Değerlendirilmemiş</option>
            </select>
          </label>
          <label className="field">
            <span>Durum</span>
            <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
              <option value="">Tümü</option>
              <option value="done">Tamamlanan</option>
              <option value="awaiting">Plan onayı bekleyen</option>
              <option value="running">Üretimi süren</option>
              <option value="failed">Hatalı</option>
            </select>
          </label>
          <label className="field">
            <span>Tarih</span>
            <select value={f.period} onChange={(e) => setF({ ...f, period: e.target.value })}>
              <option value="">Tüm zamanlar</option>
              <option value="7">Son 7 gün</option>
              <option value="30">Son 30 gün</option>
              <option value="month">Bu ay</option>
            </select>
          </label>
          <label className="field">
            <span>Tür</span>
            <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
              <option value="">Tümü</option>
              <option value="main">Yalnızca asıl içerikler</option>
              <option value="derived">Türetilenler (boyut, metin, varyant, revizyon)</option>
            </select>
          </label>
          <div className="field" style={{ justifyContent: "flex-end", display: "flex", flexDirection: "column" }}>
            <span>&nbsp;</span>
            <button className="btn small" disabled={!activeFilters} onClick={() => setF({ type: "", format_id: "", mannequin_id: "", rating: "", status: "", period: "", kind: "" })}>
              Filtreleri temizle
            </button>
          </div>
        </div>
      )}
      {err && <div className="msg err">{err}</div>}
      {items.length === 0 ? (
        <div className="card muted">{activeFilters || qDebounced ? "Bu filtrelere uyan içerik yok." : "Henüz içerik yok."}</div>
      ) : (
        <div className="gallery">
          {items.map((j) => (
            <div
              key={j.id}
              className={`tile ${selecting && sel.includes(j.id) ? "picked" : ""}`}
              onClick={() => {
                if (!selecting) return setOpen(j.id);
                if (j.status === "queued" || j.status === "running") return;
                setSel((x) => (x.includes(j.id) ? x.filter((y) => y !== j.id) : [...x, j.id]));
              }}
            >
              {selecting && j.status !== "queued" && j.status !== "running" && <span className="selbox">{sel.includes(j.id) ? "✓" : ""}</span>}
              <div className="img">
                {j.output_file ? <img src={fileUrl(j.output_file)} alt="" loading="lazy" /> : j.status === "failed" ? "Başarısız" : j.status === "awaiting" ? "Plan onay bekliyor" : "Üretiliyor…"}
              </div>
              <div className="meta">
                <div className="row between">
                  <strong style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 120 }}>{j.business_name}</strong>
                  <span className={`badge ${j.status}`}>{j.status === "done" ? (j.rating === 1 ? "👍 " : j.rating === -1 ? "👎 " : "") + j.aspect : j.status === "failed" ? "Hata" : j.status === "awaiting" ? "Onay bekliyor" : "Sürüyor"}</span>
                </div>
                <div className="muted">
                  {contentTypeDisplay(j.content_type)}
                  {j.kind === "revise_image" ? " · revizyon" : j.kind === "caption" ? " · açıklama" : j.kind === "retext" ? " · metin" : j.kind === "resize" ? " · boyut" : j.kind === "variant" ? " · varyant" : ""}
                  {j.series_index ? ` · seri #${j.series_index}` : ""}
                  {j.qc && !j.qc.ok ? " · ⚠ kontrol" : ""} · {fmtDate(j.created_at)}
                  {j.profile_name && <div>{j.profile_name}</div>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {items.length < total && (
        <div style={{ textAlign: "center", marginTop: 20 }}>
          <button className="btn" onClick={() => load(items.length)}>Daha fazla göster</button>
        </div>
      )}
      {open && (
        <div className="modal-bg" onClick={() => setOpen(null)}>
          {openIdx > 0 && (
            <button type="button" className="navarrow left" title="Önceki (←)" aria-label="Önceki içerik" onClick={(e) => { e.stopPropagation(); go(-1); }}>‹</button>
          )}
          {(openIdx < items.length - 1 || items.length < total) && openIdx >= 0 && (
            <button type="button" className="navarrow right" title="Sonraki (→)" aria-label="Sonraki içerik" onClick={(e) => { e.stopPropagation(); go(1); }}>›</button>
          )}
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ marginBottom: 14 }}>
              <h2 style={{ margin: 0 }}>
                İçerik #{open}
                {openIdx >= 0 && <span className="muted small" style={{ fontWeight: 400, marginLeft: 10 }}>{openIdx + 1} / {total}</span>}
              </h2>
              <button className="btn small" onClick={() => setOpen(null)}>Kapat</button>
            </div>
            <div style={{ maxWidth: 560, margin: "0 auto" }}>
              <JobResult
                jobId={open}
                onJobChange={(id) => {
                  setOpen(id);
                  load(0);
                }}
                onDeleted={() => {
                  setOpen(null);
                  load(0);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
