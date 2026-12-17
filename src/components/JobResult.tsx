"use client";
import { useEffect, useRef, useState } from "react";
import { api, fileUrl, fmtDate, money } from "./api";
import type { Job } from "./types";
import { aspectInfo, contentTypeLabel } from "@/lib/content";

function fullCaption(j: Job) {
  return [j.caption.trim(), j.hashtags.join(" ")].filter(Boolean).join("\n\n");
}

function slug(s: string) {
  return s
    .toLocaleLowerCase("tr")
    .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export default function JobResult({
  jobId,
  onJobChange,
  onDeleted,
  onRetry,
}: {
  jobId: number;
  onJobChange?: (id: number) => void;
  onDeleted?: () => void;
  onRetry?: () => void;
}) {
  const [job, setJob] = useState<Job | null>(null);
  const [err, setErr] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [copied, setCopied] = useState(false);
  const [revise, setRevise] = useState("");
  const [captionNote, setCaptionNote] = useState("");
  const [busy, setBusy] = useState(false);
  const started = useRef(Date.now());

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    started.current = Date.now();
    setJob(null);
    setErr("");
    async function poll() {
      try {
        const j = await api<Job>(`/api/jobs/${jobId}`);
        if (stop) return;
        setJob(j);
        if (j.status === "queued" || j.status === "running") timer = setTimeout(poll, 2000);
      } catch (e) {
        if (!stop) setErr((e as Error).message);
      }
    }
    poll();
    const tick = setInterval(() => setElapsed(Math.round((Date.now() - started.current) / 1000)), 1000);
    return () => {
      stop = true;
      clearTimeout(timer);
      clearInterval(tick);
    };
  }, [jobId]);

  if (err) return <div className="msg err">{err}</div>;
  if (!job) return <div className="placeholder"><div><div className="spinner" />Yükleniyor…</div></div>;

  const asp = aspectInfo(job.aspect);
  const active = job.status === "queued" || job.status === "running";

  async function startFollowUp(url: string, body: unknown) {
    setBusy(true);
    try {
      const r = await api<{ id: number }>(url, { body });
      setRevise("");
      setCaptionNote("");
      onJobChange?.(r.id);
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    const text = fullCaption(job!);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function remove() {
    if (!confirm("Bu içerik arşivden silinsin mi?")) return;
    try {
      await api(`/api/jobs/${job!.id}`, { method: "DELETE" });
      onDeleted?.();
    } catch (e) {
      alert((e as Error).message);
    }
  }

  if (active)
    return (
      <div className="placeholder" style={{ aspectRatio: `${asp.w}/${asp.h}` }}>
        <div>
          <div className="spinner" />
          <div style={{ fontWeight: 600 }}>{job.step || "Sırada"}</div>
          <div className="muted small">{elapsed} sn · genelde 30–90 sn sürer</div>
        </div>
      </div>
    );

  if (job.status === "failed")
    return (
      <div className="stack">
        <div className="msg err">
          <strong>Üretim başarısız.</strong>
          <div>{job.error}</div>
        </div>
        <div className="row">
          {onRetry && <button className="btn primary" onClick={onRetry}>Tekrar dene</button>}
          {onDeleted && <button className="btn danger" onClick={remove}>Sil</button>}
        </div>
      </div>
    );

  const fileName = `${slug(job.business_name || "icerik")}-${slug(contentTypeLabel(job.content_type))}-${job.id}.png`;

  return (
    <div className="stack">
      <img className="preview" src={fileUrl(job.output_file)} alt="Üretilen içerik" />
      <div className="row">
        <a className="btn primary" href={fileUrl(job.output_file, fileName)}>Görseli indir</a>
        <button className="btn" onClick={copy}>{copied ? "Kopyalandı ✓" : "Açıklamayı kopyala"}</button>
        {onDeleted && <button className="btn danger" onClick={remove}>Sil</button>}
      </div>
      <div>
        <h3>Açıklama</h3>
        <div className="caption">
          {job.caption}
          {job.hashtags.length > 0 && (
            <>
              {"\n\n"}
              <span className="tags">{job.hashtags.join(" ")}</span>
            </>
          )}
        </div>
      </div>
      {job.plan && (job.plan.headline || job.plan.subtext || job.plan.cta) && (
        <div className="small">
          <h3>Görsel üstü metin</h3>
          {[job.plan.headline, job.plan.subtext, job.plan.cta].filter(Boolean).join(" · ")}
        </div>
      )}
      <div className="card" style={{ padding: 14 }}>
        <label className="field">
          <span>Görseli revize et</span>
          <textarea
            rows={2}
            style={{ minHeight: 56 }}
            value={revise}
            onChange={(e) => setRevise(e.target.value)}
            placeholder="Örn: arka planı daha açık yap, başlığı büyüt"
          />
        </label>
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn" disabled={busy || !revise.trim()} onClick={() => startFollowUp(`/api/jobs/${job.id}/revise`, { note: revise })}>
            Revize et
          </button>
        </div>
        <label className="field" style={{ marginTop: 14 }}>
          <span>Açıklamayı yenile</span>
          <input value={captionNote} onChange={(e) => setCaptionNote(e.target.value)} placeholder="İsteğe bağlı: daha kısa, daha samimi…" />
        </label>
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn" disabled={busy} onClick={() => startFollowUp(`/api/jobs/${job.id}/caption`, { note: captionNote })}>
            Açıklamayı yenile
          </button>
        </div>
      </div>
      <div className="muted small">
        #{job.id} · {fmtDate(job.created_at)} · {contentTypeLabel(job.content_type)} · {job.aspect} · Maliyet: {money(job.cost)}
        {job.text_model && <> · Metin: <span className="mono">{job.text_model}</span></>}
        {job.image_model && <> · Görsel: <span className="mono">{job.image_model}</span></>}
        {job.kind !== "full" && job.parent_id && <> · #{job.parent_id} içeriğinden {job.kind === "caption" ? "açıklama yenilemesi" : "revizyon"}</>}
      </div>
    </div>
  );
}
