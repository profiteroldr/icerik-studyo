"use client";
import { ask, notify } from "./Dialogs";
import { useEffect, useRef, useState } from "react";
import { api, fileUrl, fmtDate, money } from "./api";
import type { Extras, Job, Plan } from "./types";
import CtaPicker from "./CtaPicker";
import ExtrasFields from "./ExtrasFields";
import { ASPECTS, aspectInfo, compositionInfo, optLabel, POSES, contentTypeLabel, contentTypeDisplay, DISLIKE_REASONS, PANEL_SIDES, TEXT_POSITIONS } from "@/lib/content";

function fullCaption(j: { caption: string; hashtags: string[] }) {
  return [j.caption.trim(), j.hashtags.join(" ")].filter(Boolean).join("\n\n");
}

function slug(s: string) {
  return s
    .toLocaleLowerCase("tr")
    .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const KIND_TEXT: Record<string, string> = {
  revise_image: "revizyon",
  caption: "açıklama yenilemesi",
  retext: "metin düzenlemesi",
  resize: "boyut uyarlaması",
};

function PlanEditor({ job, onApproved, onReplan }: { job: Job; onApproved: () => void; onReplan: () => void }) {
  const p = job.plan!;
  const [plan, setPlan] = useState<Plan>(p);
  const [tags, setTags] = useState(p.hashtags.join(" "));
  const [note, setNote] = useState("");
  const [showPrompt, setShowPrompt] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof Plan, v: string) => setPlan((x) => ({ ...x, [k]: v }));
  const tagCount = tags.split(/\s+/).filter(Boolean).length;

  async function approve() {
    setBusy(true);
    setErr("");
    try {
      await api(`/api/jobs/${job.id}/approve`, { body: { plan: { ...plan, items: (plan.items ?? []).map((x) => x.trim()).filter(Boolean), hashtags: tags } } });
      onApproved();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  async function replan() {
    setBusy(true);
    setErr("");
    try {
      await api(`/api/jobs/${job.id}/replan`, { body: { note } });
      onReplan();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <div className="msg info">
        {job.status === "failed" ? "Görsel üretilemedi. Planı kontrol edip tekrar deneyebilirsin." : "Plan hazır. Kontrol et, istersen düzenle, sonra görseli üret."}
        <span className="muted"> · Şu ana kadar: {money(job.cost)}</span>
      </div>
      {job.status === "failed" && job.error && <div className="msg err">{job.error}</div>}
      {job.text_mode !== "none" && (
        <>
          <label className="field"><span>Başlık</span><input value={plan.headline} onChange={(e) => set("headline", e.target.value)} /></label>
          <div className="grid2">
            <label className="field"><span>Destek metni</span><input value={plan.subtext} onChange={(e) => set("subtext", e.target.value)} /></label>
            <div className="field"><span>Buton yazısı (CTA)</span><CtaPicker value={plan.cta} onChange={(v) => set("cta", v)} /></div>
          </div>
          {(job.full_design || job.text_mode === "template" || (plan.items?.length ?? 0) > 0) && (
            <label className="field">
              <span>Maddeler (her satır bir ikonlu madde)</span>
              <textarea rows={4} value={(plan.items ?? []).join("\n")} onChange={(e) => setPlan((x) => ({ ...x, items: e.target.value.split("\n") }))} />
            </label>
          )}
        </>
      )}
      <label className="field"><span>Açıklama</span><textarea rows={6} value={plan.caption} onChange={(e) => set("caption", e.target.value)} /></label>
      <label className="field">
        <span>Hashtagler ({tagCount}/5)</span>
        <input value={tags} onChange={(e) => setTags(e.target.value)} className={tagCount !== 5 ? "warn" : ""} />
      </label>
      <div>
        <button className="btn small" onClick={() => setShowPrompt(!showPrompt)}>{showPrompt ? "Tasarım talimatını gizle" : "Tasarım talimatını göster"}</button>
        {showPrompt && (
          <textarea style={{ marginTop: 8 }} rows={7} className="mono" value={plan.image_prompt} onChange={(e) => set("image_prompt", e.target.value)} />
        )}
      </div>
      {err && <div className="msg err">{err}</div>}
      <button className="btn primary big" onClick={approve} disabled={busy}>Görseli üret</button>
      <div className="card" style={{ padding: 14 }}>
        <label className="field">
          <span>Planı yeniden yazdır</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="İsteğe bağlı: daha samimi, fiyatı başlıkta kullan…" />
        </label>
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn" onClick={replan} disabled={busy}>Yeni plan</button>
        </div>
      </div>
    </div>
  );
}

function RetextForm({ job, onDone }: { job: Job; onDone: (id: number) => void }) {
  const [t, setT] = useState({ headline: job.plan?.headline ?? "", subtext: job.plan?.subtext ?? "", cta: job.plan?.cta ?? "", position: job.text_position });
  const [items, setItems] = useState((job.plan?.items ?? []).join("\n"));
  const [ex, setEx] = useState<Extras>(job.extras ?? {});
  const tpl = job.text_mode === "template";
  const sys = job.text_mode === "system" || tpl;
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      const r = await api<{ id: number }>(`/api/jobs/${job.id}/retext`, { body: { ...t, extras: ex, ...(tpl ? { items: items.split("\n") } : {}) } });
      onDone(r.id);
    } catch (e) {
      notify((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="stack" style={{ gap: 0 }}>
      {sys && (
        <>
          <label className="field"><span>Başlık</span><input value={t.headline} onChange={(e) => setT({ ...t, headline: e.target.value })} /></label>
          <div className="grid2" style={{ marginTop: 8 }}>
            <label className="field"><span>Destek metni</span><input value={t.subtext} onChange={(e) => setT({ ...t, subtext: e.target.value })} /></label>
            <div className="field"><span>Buton yazısı</span><CtaPicker value={t.cta} onChange={(v) => setT({ ...t, cta: v })} /></div>
          </div>
          {tpl && (
            <label className="field" style={{ marginTop: 8 }}>
              <span>Maddeler (her satır bir ikonlu madde)</span>
              <textarea rows={3} value={items} onChange={(e) => setItems(e.target.value)} />
            </label>
          )}
          <div className="seg" style={{ marginTop: 8 }}>
            {(tpl ? PANEL_SIDES : TEXT_POSITIONS).map((p) => (
              <button key={p.id} className={t.position === p.id ? "on" : ""} onClick={() => setT({ ...t, position: p.id })}>{p.label}</button>
            ))}
          </div>
        </>
      )}
      <div style={{ marginTop: sys ? 12 : 0 }}>
        <ExtrasFields value={ex} onChange={setEx} />
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn" onClick={save} disabled={busy}>{busy ? "Basılıyor…" : "Yeniden bas (ücretsiz)"}</button>
      </div>
    </div>
  );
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
  const [reload, setReload] = useState(0);
  const [panel, setPanel] = useState<"" | "text" | "revise" | "caption" | "size" | "plan">("");
  const [reasons, setReasons] = useState<string[]>([]);
  const [vbusy, setVbusy] = useState(false);
  const started = useRef(Date.now());

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    started.current = Date.now();
    setErr("");
    async function poll() {
      try {
        const j = await api<Job>(`/api/jobs/${jobId}`);
        if (stop) return;
        setJob(j);
        setReasons(j.feedback_reasons ?? []);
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
  }, [jobId, reload]);

  useEffect(() => {
    setJob(null);
    setPanel("");
  }, [jobId]);

  if (err) return <div className="msg err">{err}</div>;
  if (!job) return <div className="placeholder"><div><div className="spinner" />Yükleniyor…</div></div>;

  const asp = aspectInfo(job.aspect);
  const active = job.status === "queued" || job.status === "running";
  const refresh = () => {
    setJob((j) => (j ? { ...j, status: "queued", step: "Sırada" } : j));
    setReload((r) => r + 1);
  };

  async function makeVariants() {
    if (!job) return;
    setBusy(true);
    setVbusy(true);
    try {
      const r = await api<{ ids: number[] }>(`/api/jobs/${job.id}/variants`, { body: { count: 3 } });
      notify(`${r.ids.length} başlık varyantı hazır.`, "ok");
      setReload((x) => x + 1);
    } catch (e) {
      notify((e as Error).message, "err");
    } finally {
      setBusy(false);
      setVbusy(false);
    }
  }

  async function startFollowUp(url: string, body: unknown) {
    setBusy(true);
    try {
      const r = await api<{ id: number }>(url, { body });
      setRevise("");
      setCaptionNote("");
      onJobChange?.(r.id);
    } catch (e) {
      notify((e as Error).message, "err");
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
    notify("Açıklama ve hashtagler kopyalandı.", "ok");
    setTimeout(() => setCopied(false), 1500);
  }

  async function remove() {
    if (!(await ask("Bu içerik arşivden silinsin mi?", { danger: true }))) return;
    try {
      await api(`/api/jobs/${job!.id}`, { method: "DELETE" });
      notify("İçerik silindi.", "ok");
      onDeleted?.();
    } catch (e) {
      notify((e as Error).message, "err");
    }
  }

  async function rate(v: number, rs: string[] = []) {
    const next = job!.rating === v && !rs.length ? 0 : v;
    const r = await api<{ rating: number | null; feedback_reasons: string[] }>(`/api/jobs/${job!.id}/rate`, { body: { rating: next, reasons: rs } }).catch(() => null);
    if (r) {
      setJob({ ...job!, rating: r.rating, feedback_reasons: r.feedback_reasons });
      setReasons(r.feedback_reasons);
    }
  }

  function toggleReason(id: string) {
    const next = reasons.includes(id) ? reasons.filter((x) => x !== id) : [...reasons, id];
    setReasons(next);
    rate(-1, next);
  }

  if (active)
    return (
      <div className="placeholder" style={{ aspectRatio: job.plan ? `${asp.w}/${asp.h}` : "4/3" }}>
        <div>
          <div className="spinner" />
          <div style={{ fontWeight: 600 }}>{job.step || "Sırada"}</div>
          <div className="muted small">{elapsed} sn</div>
        </div>
      </div>
    );

  if ((job.status === "awaiting" || job.status === "failed") && job.kind === "full" && job.plan)
    return (
      <div className="stack">
        <PlanEditor job={job} onApproved={refresh} onReplan={refresh} />
        {onDeleted && <button className="btn danger small" onClick={remove}>Sil</button>}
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
        <div className="row" style={{ gap: 4, marginLeft: "auto" }}>
          <button className={`btn small ${job.rating === 1 ? "liked" : ""}`} title="Beğendim – sonraki üretimlerde örnek alınır" onClick={() => rate(1)}>👍</button>
          <button className={`btn small ${job.rating === -1 ? "disliked" : ""}`} title="Beğenmedim – bu tarzdan kaçınılır" onClick={() => rate(-1)}>👎</button>
        </div>
      </div>
      {job.rating === -1 && (
        <div className="card" style={{ padding: 12 }}>
          <div className="small" style={{ marginBottom: 8 }}>Neyi beğenmedin? (seçtiklerin sonraki üretimlerde kural olarak kullanılır)</div>
          <div className="chips">
            {DISLIKE_REASONS.map((d) => (
              <button key={d.id} className={reasons.includes(d.id) ? "on" : ""} onClick={() => toggleReason(d.id)}>
                {d.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {job.qc && !job.qc.ok && (
        <div className="msg info">
          <strong>Kalite kontrolü uyarıları:</strong>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
            {job.qc.issues.map((x, i) => <li key={i}>{x}</li>)}
          </ul>
          <div style={{ marginTop: 6 }}>Gerekirse “Görseli revize et” veya “Aynı planla yeniden üret” kullan.</div>
        </div>
      )}
      {job.qc && job.qc.ok && <div className="muted small">✓ Kalite kontrolü: belirgin sorun bulunmadı.</div>}
      {job.children && job.children.length > 0 && (
        <div>
          <h3>{job.kind === "resize" ? "Asıl görsel ve diğer boyutlar" : "Diğer boyutlar"}</h3>
          <div className="children">
            {job.children.map((c) => (
              <button key={c.id} type="button" className={`childbtn ${c.original ? "orig" : ""}`} onClick={() => onJobChange?.(c.id)} title={c.original ? "Asıl görseli aç" : `${c.aspect} sürümünü aç`}>
                <img src={fileUrl(c.output_file)} alt="" />
                <span className="small">{c.original ? `Asıl görsel · ${c.aspect}` : c.aspect}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {job.variants && job.variants.length > 0 && (
        <div>
          <h3>Başlık varyantları (A/B)</h3>
          <div className="children">
            {job.variants.map((v, i) => (
              <button
                key={v.id}
                type="button"
                className={`childbtn ${v.id === job.id ? "orig" : ""}`}
                onClick={() => v.id !== job.id && onJobChange?.(v.id)}
                title={v.headline}
              >
                <img src={fileUrl(v.output_file)} alt="" />
                <span className="small">
                  {v.original ? "Asıl" : `Varyant ${String.fromCharCode(65 + i)}`}
                  {v.rating === 1 ? " 👍" : v.rating === -1 ? " 👎" : ""}
                </span>
              </button>
            ))}
          </div>
          <div className="muted small" style={{ marginTop: 4 }}>İkisini de paylaşıp hangisinin daha iyi çalıştığını 👍 / 👎 ile işaretleyebilirsin; sistem beğenilen başlıkları sonraki planlarda örnek alır.</div>
        </div>
      )}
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
      <div className="seg">
        {job.plan && (
          <button className={panel === "plan" ? "on" : ""} onClick={() => setPanel(panel === "plan" ? "" : "plan")}>Planı göster</button>
        )}
        <button className={panel === "text" ? "on" : ""} onClick={() => setPanel(panel === "text" ? "" : "text")}>
          {job.text_mode === "system" || job.text_mode === "template" ? "Metni / öğeleri düzenle (ücretsiz)" : "Grafik öğeleri düzenle (ücretsiz)"}
        </button>
        {(job.text_mode === "system" || job.text_mode === "template") && job.status === "done" && (
          <button disabled={busy} onClick={makeVariants} title="Aynı görsel üzerinde 3 farklı başlık/metin seti (tek kısa metin çağrısı)">
            {vbusy ? "Varyantlar hazırlanıyor…" : "Başlık varyantları (A/B)"}
          </button>
        )}
        <button className={panel === "revise" ? "on" : ""} onClick={() => setPanel(panel === "revise" ? "" : "revise")}>Görseli revize et</button>
        <button className={panel === "caption" ? "on" : ""} onClick={() => setPanel(panel === "caption" ? "" : "caption")}>Açıklamayı yenile</button>
        <button disabled={busy} onClick={() => startFollowUp(`/api/jobs/${job.id}/regenerate`, {})} title="Metin modeline gitmeden aynı planla yeni görsel">
          Aynı planla yeniden üret
        </button>
        <button className={panel === "size" ? "on" : ""} onClick={() => setPanel(panel === "size" ? "" : "size")}>Başka boyut (ücretsiz)</button>
      </div>
      {panel !== "" && (
        <div className="card" style={{ padding: 14 }}>
          {panel === "text" && <RetextForm job={job} onDone={(id) => onJobChange?.(id)} />}
          {panel === "revise" && (
            <>
              <label className="field">
                <span>Görselde ne değişsin?</span>
                <textarea rows={2} style={{ minHeight: 56 }} value={revise} onChange={(e) => setRevise(e.target.value)} placeholder="Örn: arka planı daha açık yap, ürünü biraz büyüt" />
              </label>
              <div className="row" style={{ marginTop: 8 }}>
                <button className="btn" disabled={busy || !revise.trim()} onClick={() => startFollowUp(`/api/jobs/${job.id}/revise`, { note: revise })}>Revize et</button>
              </div>
            </>
          )}
          {panel === "plan" && job.plan && (
            <div className="stack">
              <dl className="plan-view">
                <dt>Başlık</dt><dd>{job.plan.headline || "—"}</dd>
                <dt>Destek metni</dt><dd>{job.plan.subtext || "—"}</dd>
                <dt>CTA</dt><dd>{job.plan.cta || "—"}</dd>
                {job.plan.items?.length ? (<><dt>Maddeler</dt><dd>{job.plan.items.join(" · ")}</dd></>) : null}
                <dt>Kompozisyon</dt><dd>{compositionInfo(job.composition).label}</dd>
                <dt>Not</dt><dd>{job.note || "—"}</dd>
                <dt>Tasarım talimatı</dt><dd className="mono">{job.plan.image_prompt}</dd>
                <dt>Plan kaynağı</dt>
                <dd>
                  {job.plan_source === "copy" ? "Arşivden aynen kullanıldı" : job.plan_source === "reference" ? "Arşivdeki bir plan örnek alınarak yazıldı" : "Yapay zekâ yazdı"}
                  {job.ref_job_id ? ` (#${job.ref_job_id}${job.ref_headline ? ` – ${job.ref_headline}` : ""})` : ""}
                </dd>
              </dl>
              <div className="row">
                <a className="btn small primary" href={`/?plan=${job.kind === "full" ? job.id : job.parent_id ?? job.id}`}>Bu planla yeni içerik</a>
              </div>
            </div>
          )}
          {panel === "size" && (
            <>
              <div className="small" style={{ marginBottom: 8 }}>Aynı görsel yapay zekâya gitmeden seçilen boyuta uyarlanır; yazılar yeniden basılır.</div>
              <div className="seg">
                {ASPECTS.filter((a) => a.id !== job.aspect).map((a) => (
                  <button key={a.id} disabled={busy} onClick={() => startFollowUp(`/api/jobs/${job.id}/resize`, { aspect: a.id })}>{a.label}</button>
                ))}
              </div>
            </>
          )}
          {panel === "caption" && (
            <>
              <label className="field">
                <span>Açıklama için istek (isteğe bağlı)</span>
                <input value={captionNote} onChange={(e) => setCaptionNote(e.target.value)} placeholder="Daha kısa, daha samimi…" />
              </label>
              <div className="row" style={{ marginTop: 8 }}>
                <button className="btn" disabled={busy} onClick={() => startFollowUp(`/api/jobs/${job.id}/caption`, { note: captionNote })}>Açıklamayı yenile</button>
              </div>
            </>
          )}
        </div>
      )}
      <div className="row between">
        <div className="muted small">
          #{job.id} · {fmtDate(job.created_at)} · {contentTypeDisplay(job.content_type)} · {job.aspect} · Maliyet: {money(job.cost)}
          {job.profile_name && <> · Profil: {job.profile_name}</>}
          {job.composition && job.composition !== "auto" && <> · {compositionInfo(job.composition).label}</>}
          {job.series_index && <> · Seri #{job.series_index}</>}
          {job.format_name && <> · Format: {job.format_name}</>}
          {job.mannequin_name && <> · Manken: {job.mannequin_name}{job.styling?.pose ? ` (${optLabel(POSES, job.styling.pose)})` : ""}</>}
          {job.image_model && <> · <span className="mono">{job.image_model}</span></>}
          {job.kind !== "full" && job.parent_id && <> · #{job.parent_id} içeriğinden {KIND_TEXT[job.kind]}</>}
        </div>
        {onDeleted && <button className="btn danger small" onClick={remove}>Sil</button>}
      </div>
    </div>
  );
}
