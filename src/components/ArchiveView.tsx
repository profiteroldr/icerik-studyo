"use client";
import { ask, notify } from "./Dialogs";
import { useCallback, useEffect, useState } from "react";
import { api, fileUrl, fmtDate, money } from "./api";
import JobResult from "./JobResult";
import type { Business, Job } from "./types";
import { contentTypeDisplay } from "@/lib/content";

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

  const openIdx = open ? items.findIndex((j) => j.id === open) : -1;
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
        const r = await api<{ total: number; items: Job[] }>(`/api/jobs?${q}`);
        setTotal(r.total);
        setItems((prev) => (offset ? [...prev, ...r.items] : r.items));
        return r.items;
      } catch (e) {
        setErr((e as Error).message);
        return [] as Job[];
      }
    },
    [bid, qDebounced]
  );

  useEffect(() => {
    api<Business[]>("/api/businesses").then(setBusinesses).catch(() => {});
    api<typeof stats>("/api/stats").then(setStats).catch(() => {});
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
      {err && <div className="msg err">{err}</div>}
      {items.length === 0 ? (
        <div className="card muted">Henüz içerik yok.</div>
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
                  {j.kind === "revise_image" ? " · revizyon" : j.kind === "caption" ? " · açıklama" : j.kind === "retext" ? " · metin" : j.kind === "resize" ? " · boyut" : ""}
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
              <div className="row" style={{ gap: 6 }}>
                <button className="btn small" onClick={() => go(-1)} disabled={openIdx <= 0}>‹ Önceki</button>
                <button className="btn small" onClick={() => go(1)} disabled={openIdx < 0 || (openIdx >= items.length - 1 && items.length >= total)}>Sonraki ›</button>
                <button className="btn small" onClick={() => setOpen(null)}>Kapat</button>
              </div>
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
