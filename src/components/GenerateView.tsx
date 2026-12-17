"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, storageGet, storageSet } from "./api";
import AssetPicker from "./AssetPicker";
import JobResult from "./JobResult";
import type { Asset, Business } from "./types";
import { ASPECTS, CONTENT_TYPES, DEFAULT_ASPECT, PLACEMENT_MODES, TEXT_MODES, TEXT_POSITIONS } from "@/lib/content";

type FullBusiness = Business & { assets: Asset[] };

export default function GenerateView() {
  const [businesses, setBusinesses] = useState<Business[] | null>(null);
  const [bid, setBid] = useState<number | null>(null);
  const [biz, setBiz] = useState<FullBusiness | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [contentType, setContentType] = useState<string>("reklam");
  const [aspect, setAspect] = useState<string>(DEFAULT_ASPECT);
  const [note, setNote] = useState("");
  const [logoMode, setLogoMode] = useState("overlay");
  const [contactMode, setContactMode] = useState("none");
  const [logoId, setLogoId] = useState<number | null>(null);
  const [textMode, setTextMode] = useState("system");
  const [textPos, setTextPos] = useState("ust");
  const [autoApprove, setAutoApprove] = useState(false);
  const [jobId, setJobId] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [modelsReady, setModelsReady] = useState(true);

  useEffect(() => {
    api<Business[]>("/api/businesses")
      .then((list) => {
        setBusinesses(list);
        const saved = Number(storageGet("iu.business"));
        const pick = list.find((b) => b.id === saved) ?? list[0];
        if (storageGet("iu.autoApprove") === "1") setAutoApprove(true);
        const tm = storageGet("iu.textMode");
        if (tm) setTextMode(tm);
        if (pick) setBid(pick.id);
      })
      .catch((e) => setErr(e.message));
    api<{ models: { textModel: string; imageModel: string } }>("/api/settings")
      .then((s) => setModelsReady(!!s.models.textModel && !!s.models.imageModel))
      .catch(() => {});
  }, []);

  const loadBiz = useCallback(async (id: number) => {
    const b = await api<FullBusiness>(`/api/businesses/${id}`);
    setBiz(b);
    setLogoId(b.logo_asset_id);
    const hasLogo = b.assets.some((a) => a.kind === "logo");
    setLogoMode((m) => (hasLogo ? (m === "none" ? "overlay" : m) : "none"));
    const hasContact = !!(b.phone || b.instagram || b.website || b.email);
    setContactMode((m) => (hasContact ? m : "none"));
  }, []);

  useEffect(() => {
    if (!bid) return;
    storageSet("iu.business", String(bid));
    setSelected([]);
    loadBiz(bid).catch((e) => setErr(e.message));
  }, [bid, loadBiz]);

  function toggle(id: number) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 8 ? s : [...s, id]));
  }

  const setAssets = useCallback((assets: Asset[]) => setBiz((b) => (b ? { ...b, assets } : b)), []);

  function onUploaded(created: Asset[]) {
    setBiz((b) => (b ? { ...b, assets: [...created, ...b.assets] } : b));
    setSelected((s) => [...s, ...created.map((a) => a.id)].slice(-8));
  }

  async function generate() {
    if (!biz) return;
    setErr("");
    setBusy(true);
    try {
      const r = await api<{ id: number }>("/api/generate", {
        body: {
          business_id: biz.id,
          content_type: contentType,
          aspect,
          note,
          logo_mode: logoMode,
          contact_mode: contactMode,
          logo_asset_id: logoId,
          asset_ids: selected,
          text_mode: textMode,
          text_position: textPos,
          auto_approve: autoApprove,
        },
      });
      setJobId(r.id);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (businesses === null) return <div className="muted">Yükleniyor…</div>;
  if (businesses.length === 0)
    return (
      <div className="card stack" style={{ maxWidth: 520 }}>
        <h1>İçerik Üret</h1>
        <div>İçerik üretmek için önce bir işletme oluşturun.</div>
        <div>
          <Link className="btn primary" href="/isletmeler/yeni">İşletme oluştur</Link>
        </div>
      </div>
    );

  const logos = biz?.assets.filter((a) => a.kind === "logo") ?? [];
  const hasContact = !!biz && !!(biz.phone || biz.instagram || biz.website || biz.email);

  return (
    <div>
      <h1>İçerik Üret</h1>
      {!modelsReady && (
        <div className="msg info" style={{ marginBottom: 16 }}>
          Üretime başlamadan önce <Link href="/ayarlar">Ayarlar</Link> sayfasından API anahtarını girip metin ve görsel modelini seçin.
        </div>
      )}
      <div className="split">
        <div className="stack">
          <div className="card">
            <div className="row between">
              <label className="field" style={{ flex: 1, minWidth: 220 }}>
                <span>İşletme</span>
                <select value={bid ?? ""} onChange={(e) => setBid(Number(e.target.value))}>
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </label>
              <div className="row" style={{ alignSelf: "flex-end" }}>
                {biz && <Link className="btn" href={`/isletmeler/${biz.id}`}>Düzenle</Link>}
                <Link className="btn" href="/isletmeler/yeni">Yeni işletme</Link>
              </div>
            </div>
          </div>

          {biz && (
            <>
              <div className="card">
                <h2>Ürün görselleri</h2>
                <AssetPicker businessId={biz.id} kind="product" assets={biz.assets} selected={selected} onToggle={toggle} onUploaded={onUploaded} onAssetsChange={setAssets} />
                <h2 style={{ marginTop: 20 }}>Model görselleri</h2>
                <AssetPicker businessId={biz.id} kind="model" assets={biz.assets} selected={selected} onToggle={toggle} onUploaded={onUploaded} onAssetsChange={setAssets} />
                <div className="muted small" style={{ marginTop: 10 }}>{selected.length} görsel seçili (en fazla 8)</div>
              </div>

              <div className="card stack">
                <div>
                  <h2>İçerik türü</h2>
                  <div className="seg">
                    {CONTENT_TYPES.map((c) => (
                      <button key={c.id} className={contentType === c.id ? "on" : ""} onClick={() => setContentType(c.id)}>{c.label}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <h2>Boyut</h2>
                  <div className="seg">
                    {ASPECTS.map((a) => (
                      <button key={a.id} className={aspect === a.id ? "on" : ""} onClick={() => setAspect(a.id)}>{a.label}</button>
                    ))}
                  </div>
                </div>
                <div className="grid2">
                  <label className="field">
                    <span>Görsel üstü metin</span>
                    <select
                      value={textMode}
                      onChange={(e) => {
                        setTextMode(e.target.value);
                        storageSet("iu.textMode", e.target.value);
                      }}
                    >
                      {TEXT_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                    </select>
                  </label>
                  {textMode === "system" ? (
                    <div className="field">
                      <span style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}>Metin konumu</span>
                      <div className="seg">
                        {TEXT_POSITIONS.map((p) => (
                          <button key={p.id} className={textPos === p.id ? "on" : ""} onClick={() => setTextPos(p.id)}>{p.label}</button>
                        ))}
                      </div>
                    </div>
                  ) : <div />}
                </div>
                <div className="grid2">
                  <label className="field">
                    <span>Logo</span>
                    <select value={logoMode} onChange={(e) => setLogoMode(e.target.value)} disabled={!logos.length}>
                      {logos.length ? PLACEMENT_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>) : <option value="none">İşletmenin logosu yok</option>}
                    </select>
                  </label>
                  <label className="field">
                    <span>İletişim bilgileri</span>
                    <select value={contactMode} onChange={(e) => setContactMode(e.target.value)} disabled={!hasContact}>
                      {hasContact ? PLACEMENT_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>) : <option value="none">İletişim bilgisi girilmemiş</option>}
                    </select>
                  </label>
                </div>
                {logos.length > 1 && logoMode !== "none" && (
                  <label className="field">
                    <span>Kullanılacak logo</span>
                    <select value={logoId ?? ""} onChange={(e) => setLogoId(Number(e.target.value))}>
                      {logos.map((l, i) => (
                        <option key={l.id} value={l.id}>
                          {l.original_name || `Logo ${i + 1}`}{l.id === biz.logo_asset_id ? " (varsayılan)" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="field">
                  <span>Not (isteğe bağlı)</span>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={4}
                    placeholder={
                      contentType === "ozel_gun"
                        ? "Hangi özel gün? Örn: Ramazan Bayramı. Olmasını / olmamasını istediklerin…"
                        : "Ürün bilgisi, fiyat, kampanya detayı, olmasını / olmamasını istediklerin…"
                    }
                  />
                </label>
                {err && <div className="msg err">{err}</div>}
                <label className="check">
                  <input
                    type="checkbox"
                    checked={autoApprove}
                    onChange={(e) => {
                      setAutoApprove(e.target.checked);
                      storageSet("iu.autoApprove", e.target.checked ? "1" : "0");
                    }}
                  />
                  Planı görmeden doğrudan görseli üret
                </label>
                <button className="btn primary big" onClick={generate} disabled={busy || !biz}>
                  {busy ? "Başlatılıyor…" : autoApprove ? "İçerik Üret" : "Plan Oluştur"}
                </button>
              </div>
            </>
          )}
        </div>

        <div className="card sticky">
          <h2>Sonuç</h2>
          {jobId ? (
            <JobResult jobId={jobId} onJobChange={setJobId} onRetry={generate} />
          ) : (
            <div className="placeholder" style={{ aspectRatio: ASPECTS.find((a) => a.id === aspect)?.id.replace(":", "/") }}>
              {autoApprove ? "Üretilen içerik burada görünecek." : "Önce plan (metinler) gelir; onaylayınca görsel üretilir."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
