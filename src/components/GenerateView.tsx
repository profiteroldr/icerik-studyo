"use client";
import { askText, notify } from "./Dialogs";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, fileUrl, storageGet, storageSet } from "./api";
import AssetPicker from "./AssetPicker";
import JobResult from "./JobResult";
import type { Asset, Business, Extras, Format, Job, PlanItem, Profile, Styling } from "./types";
import CtaPicker from "./CtaPicker";
import ExtrasFields from "./ExtrasFields";
import MannequinSection from "./MannequinSection";
import ImportModal, { ImportResult } from "./ImportModal";
import PlanPicker from "./PlanPicker";
import NoteBar from "./NoteBar";
import { ASPECTS, COMPOSITIONS, CONTENT_GROUPS, CONTENT_TYPES, contentGroupOf, contentTypeDisplay, DEFAULT_ASPECT, PLACEMENT_MODES, TEXT_MODES, TEXT_POSITIONS, PANEL_SIDES } from "@/lib/content";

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
  const [cta, setCta] = useState("");
  const [ctaKey, setCtaKey] = useState(0);
  const [autoApprove, setAutoApprove] = useState(false);
  const [jobId, setJobId] = useState<number | null>(null);
  const [seriesIds, setSeriesIds] = useState<number[]>([]);
  const [composition, setComposition] = useState("auto");
  const [seriesCount, setSeriesCount] = useState(1);
  const [extraStory, setExtraStory] = useState(false);
  const pendingPlan = useRef<PlanItem | null>(null);
  const [planMode, setPlanMode] = useState<"ai" | "archive">("ai");
  const [extras, setExtras] = useState<Extras>({});
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [mannequinId, setMannequinId] = useState<number | null>(null);
  const [styling, setStyling] = useState<Styling>({});
  const [settingsOpen, setSettingsOpen] = useState(true);
  const extrasCount = [extras.price, extras.discount, extras.ribbon].filter((x) => x && x.trim()).length + (extras.frame ? 1 : 0);
  const [showImport, setShowImport] = useState(false);
  const [refPlan, setRefPlan] = useState<PlanItem | null>(null);
  const [useAs, setUseAs] = useState<"copy" | "reference">("copy");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [profileId, setProfileId] = useState<number | null>(null);
  const [defMsg, setDefMsg] = useState("");
  const [formats, setFormats] = useState<Format[]>([]);
  const [formatId, setFormatId] = useState<number | null>(null);
  const format = formats.find((f) => f.id === formatId) ?? null;

  useEffect(() => {
    const planParam = Number(new URLSearchParams(window.location.search).get("plan")) || null;
    api<Business[]>("/api/businesses")
      .then(async (list) => {
        setBusinesses(list);
        if (planParam) {
          const j = await api<Job>(`/api/jobs/${planParam}`).catch(() => null);
          if (j?.plan && list.some((b) => b.id === j.business_id)) {
            pendingPlan.current = {
              id: j.id,
              business_id: j.business_id,
              business_name: j.business_name ?? "",
              status: j.status,
              content_type: j.content_type,
              aspect: j.aspect,
              composition: j.composition,
              text_mode: j.text_mode,
              note: j.note,
              plan: j.plan,
              caption: j.caption,
              hashtags: j.hashtags,
              output_file: j.output_file,
              rating: j.rating,
              created_at: j.created_at,
            };
            setBid(j.business_id);
            window.history.replaceState(null, "", "/");
            return;
          }
        }
        const saved = Number(storageGet("iu.business"));
        const pick = list.find((b) => b.id === saved) ?? list[0];
        if (storageGet("iu.autoApprove") === "1") setAutoApprove(true);
        const tm = storageGet("iu.textMode");
        if (tm) setTextMode(tm);
        if (pick) setBid(pick.id);
      })
      .catch((e) => setErr(e.message));
    api<Profile[]>("/api/profiles")
      .then((list) => {
        setProfiles(list);
        setProfileId((cur) => cur ?? list.find((p) => p.is_default)?.id ?? list[0]?.id ?? null);
      })
      .catch(() => setProfiles([]));
  }, []);

  const loadBiz = useCallback(async (id: number) => {
    const b = await api<FullBusiness>(`/api/businesses/${id}`);
    setBiz(b);
    setFormatId(null);
    setSettingsOpen(true);
    api<Format[]>(`/api/businesses/${id}/formats`).then(setFormats).catch(() => setFormats([]));
    setLogoId(b.logo_asset_id);
    const hasLogo = b.assets.some((a) => a.kind === "logo");
    setLogoMode((m) => (hasLogo ? (m === "none" ? "overlay" : m) : "none"));
    const hasContact = !!(b.phone || b.instagram || b.website || b.email);
    setContactMode((m) => (hasContact ? m : "none"));
    // Business defaults (saved with "İşletme varsayılanı yap")
    const d = b.defaults ?? {};
    if (d.content_type) setContentType(d.content_type);
    if (d.aspect) setAspect(d.aspect);
    if (d.text_mode) setTextMode(d.text_mode);
    if (d.text_position) setTextPos(d.text_position);
    setCta(d.cta ?? "");
    setCtaKey((k) => k + 1);
    if (d.logo_mode) setLogoMode(hasLogo ? d.logo_mode : "none");
    if (d.contact_mode) setContactMode(hasContact ? d.contact_mode : "none");
    if (typeof d.auto_approve === "boolean") setAutoApprove(d.auto_approve);
    if (d.profile_id) setProfileId(d.profile_id);
    if (d.composition) setComposition(d.composition);
    setMannequinId(b.use_mannequin ? (d.mannequin_id ?? null) : null);
    setStyling(d.styling ?? {});
    setDefMsg("");
    if (pendingPlan.current) {
      choosePlan(pendingPlan.current);
      setPlanMode("archive");
      pendingPlan.current = null;
    } else {
      setRefPlan(null);
    }
  }, []);

  useEffect(() => {
    if (!bid) return;
    storageSet("iu.business", String(bid));
    setSelected([]);
    loadBiz(bid).catch((e) => setErr(e.message));
  }, [bid, loadBiz]);

  /** Picking an archived plan also takes over its type, size, composition and text mode. */
  function choosePlan(p: PlanItem | null) {
    setRefPlan(p);
    if (!p) return;
    setContentType(p.content_type);
    setAspect(p.aspect);
    if (p.composition) setComposition(p.composition);
    if (p.text_mode) setTextMode(p.text_mode);
    if (p.note && !note.trim()) setNote(p.note);
  }

  function toggle(id: number) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 8 ? s : [...s, id]));
  }

  const setAssets = useCallback((assets: Asset[]) => {
    setBiz((b) => (b ? { ...b, assets } : b));
    setSelected((sel) => sel.filter((id) => assets.some((a) => a.id === id)));
  }, []);

  function onImported(r: ImportResult) {
    onUploaded(r.assets);
    if (r.price && !extras.price) {
      setExtras((x) => ({ ...x, price: r.price }));
      setExtrasOpen(true);
    }
    const line = [r.name && `Ürün: ${r.name}`, r.price && `Fiyat: ${r.price}`].filter(Boolean).join(", ");
    if (line) setNote((n) => (n.trim() ? `${n.trim()}\n${line}` : line));
    setShowImport(false);
  }

  function onUploaded(created: Asset[]) {
    setBiz((b) => (b ? { ...b, assets: [...created, ...b.assets] } : b));
    setSelected((s) => [...s, ...created.map((a) => a.id)].slice(-8));
  }

  async function generate() {
    if (!biz) return;
    setErr("");
    if (planMode === "archive" && !refPlan) {
      setErr("Arşivden bir plan seçin ya da “Yeni plan” seçeneğine dönün.");
      return;
    }
    setBusy(true);
    try {
      const r = await api<{ id: number; ids?: number[] }>("/api/generate", {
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
          cta: textMode === "none" ? "" : cta,
          auto_approve: autoApprove,
          profile_id: profileId,
          composition,
          series_count: planMode === "archive" && useAs === "copy" ? 1 : seriesCount,
          plan_source: planMode === "archive" && refPlan ? useAs : "ai",
          extras,
          mannequin_id: mannequinId,
          styling: mannequinId ? styling : {},
          format_id: formatId,
          ref_job_id: planMode === "archive" && refPlan ? refPlan.id : null,
          extra_story: extraStory && aspect !== "9:16",
        },
      });
      setJobId(r.id);
      setSeriesIds(r.ids && r.ids.length > 1 ? r.ids : []);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Satış + an entered discount → "İndirim / Kampanya" automatically.
  useEffect(() => {
    if (contentType === "reklam" && extras.discount?.trim()) setContentType("kampanya");
  }, [extras.discount, contentType]);

  /** A format fills type/size/layout/text position from the example post and folds the settings away. */
  function pickFormat(id: number | null) {
    setFormatId(id);
    const f = formats.find((x) => x.id === id);
    if (!f) {
      setSettingsOpen(true);
      return;
    }
    setContentType(f.content_type);
    setAspect(f.aspect);
    setComposition(f.composition || "auto");
    if (f.full_design && f.design_mode === "system") {
      // B: the system draws the text panel – logo and contact go into the panel.
      setTextMode("template");
      setTextPos(f.panel_side || "sol");
      setLogoMode((m) => (m === "none" || !logoId ? "none" : "overlay"));
      setContactMode((m) => (m === "none" ? "none" : "overlay"));
    } else if (f.full_design) {
      // The image model rebuilds the whole ad – texts, logo and contact go into the design.
      setTextMode("ai");
      setLogoMode((m) => (m === "none" || !logoId ? "none" : "ai"));
      setContactMode((m) => (m === "overlay" ? "ai" : m));
    } else if (textMode === "system") setTextPos(f.text_position);
    setSeriesCount(1);
    setSettingsOpen(false);
  }

  async function saveDefaults() {
    if (!biz) return;
    try {
      await api(`/api/businesses/${biz.id}`, {
        method: "PUT",
        body: {
          defaults: {
            content_type: contentType,
            aspect,
            text_mode: textMode,
            text_position: textPos,
            cta,
            logo_mode: logoMode,
            contact_mode: contactMode,
            profile_id: profileId,
            auto_approve: autoApprove,
            composition,
            mannequin_id: mannequinId,
            styling: mannequinId ? { ...styling, wear: undefined } : undefined,
          },
        },
      });
      notify(`Bu ayarlar "${biz.name}" için varsayılan olarak kaydedildi.`, "ok");
    } catch (e) {
      notify((e as Error).message, "err");
    }
  }

  const currentProfile = profiles?.find((p) => p.id === profileId) ?? null;
  const modelsReady = profiles === null || (!!currentProfile && !currentProfile.missing);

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
          {profiles && profiles.length === 0 ? (
            <>Üretime başlamadan önce <Link href="/ayarlar">Ayarlar</Link> sayfasından API anahtarını girip bir model profili oluşturun.</>
          ) : (
            <>Seçili model profilinde eksik model var. <Link href="/ayarlar">Ayarlar</Link> sayfasından tamamlayın.</>
          )}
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
              <label className="field" style={{ flex: 1, minWidth: 200 }}>
                <span>Model profili</span>
                <select value={profileId ?? ""} onChange={(e) => setProfileId(e.target.value ? Number(e.target.value) : null)}>
                  {(profiles ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.is_default ? " (varsayılan)" : ""}
                      {p.missing ? " – eksik" : ""}
                    </option>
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
              <div className="card stack">
                <div className="row between">
                  <h2 style={{ margin: 0 }}>Format</h2>
                  <Link className="btn small" href={`/isletmeler/${biz.id}#formatlar`}>{formats.length ? "Formatları yönet" : "Örnek içerik yükle"}</Link>
                </div>
                {formats.length === 0 ? (
                  <div className="muted small">Bu işletmenin formatı yok. İşletme sayfasında örnek paylaşımlar yükleyince burada seçebilirsin; yeni içerik aynı düzende üretilir.</div>
                ) : (
                  <>
                    <div className="fmtpick">
                      <button type="button" className={!formatId ? "on" : ""} onClick={() => pickFormat(null)}>
                        <div className="none">–</div>
                        <span>Formatsız</span>
                      </button>
                      {formats.map((f) => (
                        <button type="button" key={f.id} className={formatId === f.id ? "on" : ""} onClick={() => pickFormat(f.id)} title={f.summary} disabled={f.status === "pending"}>
                          <img src={fileUrl(f.file)} alt="" />
                          <span>{f.status === "pending" ? "İnceleniyor…" : f.name}</span>
                          {f.full_design ? <em className="fmtbadge">Tam tasarım</em> : null}
                        </button>
                      ))}
                    </div>
                    {format && (
                      <div className="msg info small">
                        {format.full_design ? (
                          <>
                            <strong>{format.name}</strong> bir <strong>tam tasarım</strong> formatı: yapay zekâ örnekteki tasarımın tamamını (başlık, ikonlu maddeler, buton, logo yeri) yeni metinlerle yeniden yapar. Metinleri plan ekranında kontrol etmen önerilir; kalite kontrol yazım hatası bulursa bir kez yeniden üretir.
                          </>
                        ) : (
                          <>
                            Yeni içerik <strong>{format.name}</strong> düzeninde üretilecek: örnek görsel “birebir uygula” talimatıyla gider, başlık ve açıklama aynı tarzda yazılır. İçerik türü, boyut, kompozisyon ve yazı konumu formattan ayarlandı.
                          </>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="card">
                <div className="row between" style={{ marginBottom: 10 }}>
                  <h2 style={{ margin: 0 }}>Ürün görselleri</h2>
                  <button className="btn small" onClick={() => setShowImport(true)}>Ürün linkinden ekle</button>
                </div>
                <AssetPicker
                  businessId={biz.id}
                  kind="product"
                  assets={biz.assets}
                  selected={selected}
                  onToggle={toggle}
                  onUploaded={onUploaded}
                  onAssetsChange={setAssets}
                  useMannequin={!!biz.use_mannequin}
                  usePatterns={!!biz.use_patterns}
                  categories={biz.categories ?? []}
                />
                <div className="muted small" style={{ marginTop: 10 }}>{selected.length} görsel seçili (en fazla 8)</div>
              </div>

              {!!biz.use_mannequin && (
              <MannequinSection
                usePatterns={!!biz.use_patterns}
                mannequinId={mannequinId}
                setMannequinId={setMannequinId}
                styling={styling}
                setStyling={setStyling}
                selectedProducts={biz.assets.filter((a) => a.kind === "product" && selected.includes(a.id))}
                onAssetChange={(a) => setAssets(biz.assets.map((x) => (x.id === a.id ? a : x)))}
              />
              )}

              <div className="card stack">
                {format && (
                  <button type="button" className="drawer-head" onClick={() => setSettingsOpen((o) => !o)} aria-expanded={settingsOpen}>
                    <span>
                      <strong>Ayarlar</strong>{" "}
                      <span className="muted small">
                        – formattan geldi: {contentTypeDisplay(contentType)} · {aspect} · {COMPOSITIONS.find((c) => c.id === composition)?.label}
                      </span>
                    </span>
                    <span className="muted">{settingsOpen ? "▴" : "▾"}</span>
                  </button>
                )}
                {(!format || settingsOpen) && (
                  <>
                <div>
                  <h2>İçerik amacı</h2>
                  <div className="seg">
                    {CONTENT_GROUPS.map((g) => (
                      <button key={g.id} className={contentGroupOf(contentType).id === g.id ? "on" : ""} onClick={() => contentGroupOf(contentType).id !== g.id && setContentType(g.subs[0].type)}>
                        {g.label}
                      </button>
                    ))}
                  </div>
                  {(() => {
                    const g = contentGroupOf(contentType);
                    const sub = g.subs.find((x) => x.type === contentType);
                    return (
                      <div className="typenote">
                        {g.desc}
                        {g.subs.length > 1 && (
                          <div className="subseg">
                            {g.subs.map((x) => (
                              <button key={x.type} type="button" className={contentType === x.type ? "on" : ""} onClick={() => setContentType(x.type)}>
                                {x.label}
                              </button>
                            ))}
                          </div>
                        )}
                        {sub?.desc ? <div className="muted small" style={{ marginTop: 6 }}>{sub.desc}</div> : null}
                      </div>
                    );
                  })()}
                </div>
                <div>
                  <h2>Boyut</h2>
                  <div className="seg">
                    {ASPECTS.map((a) => (
                      <button key={a.id} className={aspect === a.id ? "on" : ""} onClick={() => setAspect(a.id)}>{a.label}</button>
                    ))}
                  </div>
                </div>
                {aspect !== "9:16" && (
                  <label className="check">
                    <input type="checkbox" checked={extraStory} onChange={(e) => setExtraStory(e.target.checked)} />
                    Aynı görselden 9:16 hikâye sürümü de çıkar (ücretsiz)
                  </label>
                )}
                <div className="grid2">
                  <label className="field">
                    <span>Kompozisyon</span>
                    <select value={composition} onChange={(e) => setComposition(e.target.value)}>
                      {COMPOSITIONS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span>Kaç içerik?</span>
                    <select
                      value={planMode === "archive" && useAs === "copy" ? 1 : seriesCount}
                      onChange={(e) => setSeriesCount(Number(e.target.value))}
                      disabled={planMode === "archive" && useAs === "copy"}
                    >
                      <option value={1}>Tek içerik</option>
                      {[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} içerikli seri (tek metin çağrısı)</option>)}
                    </select>
                  </label>
                </div>
                <div className="grid2">
                  <label className="field">
                    <span>Görsel üstü metin</span>
                    <select
                      value={textMode}
                      onChange={(e) => {
                        const m = e.target.value;
                        setTextMode(m);
                        storageSet("iu.textMode", m);
                        const sides: readonly { id: string }[] = m === "template" ? PANEL_SIDES : TEXT_POSITIONS;
                        if (!sides.some((p) => p.id === textPos)) setTextPos(m === "template" ? "sol" : "ust");
                      }}
                    >
                      {TEXT_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                    </select>
                  </label>
                  {textMode === "system" || textMode === "template" ? (
                    <div className="field">
                      <span style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}>{textMode === "template" ? "Yazı paneli" : "Metin konumu"}</span>
                      <div className="seg">
                        {(textMode === "template" ? PANEL_SIDES : TEXT_POSITIONS).map((p) => (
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
                <div className={`drawer ${extrasOpen ? "open" : ""}`}>
                  <button type="button" className="drawer-head" onClick={() => setExtrasOpen(!extrasOpen)} aria-expanded={extrasOpen}>
                    <span>
                      <strong>Grafik öğeler</strong> <span className="muted small">– isteğe bağlı · sistem basar, ücretsiz</span>
                    </span>
                    <span className="row" style={{ gap: 8 }}>
                      {extrasCount > 0 && <span className="badge default">{extrasCount} öğe ekli</span>}
                      <span className="chev">▾</span>
                    </span>
                  </button>
                  {extrasOpen && (
                    <div className="drawer-body">
                      <ExtrasFields value={extras} onChange={setExtras} />
                    </div>
                  )}
                </div>
                  </>
                )}
                {textMode !== "none" && (
                  <div className="field">
                    <span style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}>Buton yazısı</span>
                    <CtaPicker key={`${biz.id}-${ctaKey}`} value={cta} onChange={setCta} auto />
                  </div>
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
                <NoteBar businessId={biz.id} note={note} setNote={setNote} />
              </div>

              <div className="card stack">
                <div className="row between">
                  <h2 style={{ margin: 0 }}>Plan</h2>
                  <div className="seg">
                    <button className={planMode === "ai" ? "on" : ""} onClick={() => setPlanMode("ai")}>Yeni plan (yapay zekâ)</button>
                    <button className={planMode === "archive" ? "on" : ""} onClick={() => setPlanMode("archive")}>Arşivden plan kullan</button>
                  </div>
                </div>
                {planMode === "archive" && (
                  <>
                    <PlanPicker businessId={biz.id} selected={refPlan} onSelect={choosePlan} />
                    {refPlan && (
                      <div className="card" style={{ padding: 12, background: "#fafbfc" }}>
                        <div className="small" style={{ marginBottom: 8 }}>
                          <strong>Seçili plan #{refPlan.id}:</strong> {refPlan.plan.headline}
                          {refPlan.plan.subtext && <> · {refPlan.plan.subtext}</>}
                          {refPlan.plan.cta && <> · {refPlan.plan.cta}</>}
                        </div>
                        <div className="stack" style={{ gap: 0 }}>
                          <label className="check">
                            <input type="radio" name="useAs" checked={useAs === "copy"} onChange={() => setUseAs("copy")} />
                            Aynen kullan – metin modeline gitmez (ücretsiz); planı onay ekranında düzenleyebilirsin
                          </label>
                          <label className="check" style={{ marginTop: 6 }}>
                            <input type="radio" name="useAs" checked={useAs === "reference"} onChange={() => setUseAs("reference")} />
                            Örnek al – yapay zekâ bu planın yapısını ve tonunu seçtiğin ürünlere ve nota göre yeniden yazar
                          </label>
                        </div>
                      </div>
                    )}
                  </>
                )}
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
                  {busy
                    ? "Başlatılıyor…"
                    : planMode === "archive" && refPlan && useAs === "copy"
                      ? autoApprove
                        ? "Bu planla Görseli Üret"
                        : "Planı Aç ve Düzenle"
                      : seriesCount > 1 ? (autoApprove ? `${seriesCount} İçerik Üret` : `${seriesCount} Plan Oluştur`) : autoApprove ? "İçerik Üret" : "Plan Oluştur"}
                </button>
                <div className="row between">
                  <div className="row" style={{ gap: 6 }}>
                    <button className="btn small" onClick={saveDefaults}>Bu ayarları işletme varsayılanı yap</button>
                  </div>
                  {defMsg && <span className="muted small">{defMsg}</span>}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="card sticky">
          <h2>Sonuç</h2>
          {seriesIds.length > 1 && (
            <div className="tabs">
              {seriesIds.map((id, i) => (
                <button key={id} className={jobId === id ? "on" : ""} onClick={() => setJobId(id)}>#{i + 1}</button>
              ))}
            </div>
          )}
          {jobId ? (
            <JobResult jobId={jobId} onJobChange={setJobId} onRetry={generate} />
          ) : (
            <div className="placeholder" style={{ aspectRatio: ASPECTS.find((a) => a.id === aspect)?.id.replace(":", "/") }}>
              {autoApprove ? "Üretilen içerik burada görünecek." : "Önce plan (metinler) gelir; onaylayınca görsel üretilir."}
            </div>
          )}
        </div>
      </div>
      {showImport && biz && <ImportModal businessId={biz.id} onClose={() => setShowImport(false)} onDone={onImported} />}
    </div>
  );
}
