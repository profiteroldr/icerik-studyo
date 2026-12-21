"use client";
import { askText, notify } from "./Dialogs";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, fileUrl, storageGet, storageSet } from "./api";
import AssetPicker from "./AssetPicker";
import JobResult from "./JobResult";
import type { Asset, Business, Extras, Format, Job, PlanItem, Profile, Styling, TypeData } from "./types";
import ExtrasFields from "./ExtrasFields";
import MannequinSection from "./MannequinSection";
import ImportModal, { ImportResult } from "./ImportModal";
import PlanPicker from "./PlanPicker";
import NoteBar from "./NoteBar";
import { ASPECTS, COMPOSITIONS, CONTENT_TYPES, DEFAULT_ASPECT, FIDELITY, hasTextRules, PLACEMENT_MODES, TEXT_MODES, TEXT_POSITIONS } from "@/lib/content";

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
  const [typeData, setTypeData] = useState<TypeData>({ examples: [], guides: [] });
  const [typeRef, setTypeRef] = useState("auto");
  const [guideNote, setGuideNote] = useState("");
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
    setTypeRef("auto");
    setGuideNote("");
    api<TypeData>(`/api/businesses/${id}/type-examples`).then(setTypeData).catch(() => setTypeData({ examples: [], guides: [] }));
    setFormatId(null);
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
    if (d.logo_mode) setLogoMode(hasLogo ? d.logo_mode : "none");
    if (d.contact_mode) setContactMode(hasContact ? d.contact_mode : "none");
    if (typeof d.auto_approve === "boolean") setAutoApprove(d.auto_approve);
    if (d.profile_id) setProfileId(d.profile_id);
    if (d.composition) setComposition(d.composition);
    setMannequinId(d.mannequin_id ?? null);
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

  /** Switching type applies the business's guide suggestions for that type (text position, layout). */
  function pickType(id: string) {
    setContentType(id);
    setTypeRef("auto");
    const g = typeData.guides.find((x) => x.content_type === id);
    const applied: string[] = [];
    if (g?.text_position && textMode === "system") {
      setTextPos(g.text_position);
      applied.push(`yazı konumu: ${TEXT_POSITIONS.find((p) => p.id === g.text_position)?.label.toLowerCase() ?? g.text_position}`);
    }
    if (g?.composition) {
      setComposition(g.composition);
      applied.push(`düzen: ${COMPOSITIONS.find((c) => c.id === g.composition)?.label ?? g.composition}`);
    }
    setGuideNote(applied.length ? `rehber önerisi uygulandı (${applied.join(", ")})` : "");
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
          auto_approve: autoApprove,
          profile_id: profileId,
          composition,
          series_count: planMode === "archive" && useAs === "copy" ? 1 : seriesCount,
          plan_source: planMode === "archive" && refPlan ? useAs : "ai",
          extras,
          mannequin_id: mannequinId,
          styling: mannequinId ? styling : {},
          type_ref: typeRef,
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

  /** Selecting a format copies its settings into the form (so leaving the format keeps them). */
  function pickFormat(id: number | null) {
    setFormatId(id);
    const f = formats.find((x) => x.id === id);
    if (!f) return;
    const st = f.settings;
    setContentType(st.content_type);
    setAspect(st.aspect);
    setComposition(st.composition);
    setTextMode(st.text_mode);
    setTextPos(st.text_position);
    setLogoMode(st.logo_mode);
    setContactMode(st.contact_mode);
    setExtraStory(!!st.extra_story);
    setExtras((x) => ({ price: x.price, discount: x.discount, ...(st.extras ?? {}) }));
    setMannequinId(st.mannequin_id ?? null);
    setStyling((s) => ({ ...(st.styling ?? {}), wear: s.wear, patterns: s.patterns }));
    setTypeRef(st.example_id ? String(st.example_id) : "auto");
    setSeriesCount(1);
  }

  async function saveFormat() {
    if (!biz) return;
    const name = await askText("Aynı adla kayıtlı bir format varsa ayarları güncellenir.", {
      title: "Format olarak kaydet",
      value: format?.name ?? CONTENT_TYPES.find((c) => c.id === contentType)?.label ?? "",
      placeholder: "Örn: Haftalık Kampanya",
      okLabel: "Kaydet",
    });
    if (!name?.trim()) return;
    try {
      const f = await api<Format & { updated: boolean }>(`/api/businesses/${biz.id}/formats`, {
        body: {
          name,
          settings: {
            content_type: contentType,
            aspect,
            composition,
            text_mode: textMode,
            text_position: textPos,
            logo_mode: logoMode,
            contact_mode: contactMode,
            extras: { ribbon: extras.ribbon, frame: extras.frame },
            mannequin_id: mannequinId,
            styling: mannequinId ? { ...styling, wear: undefined, patterns: undefined } : {},
            extra_story: extraStory,
            example_id: /^\d+$/.test(typeRef) ? Number(typeRef) : null,
          },
        },
      });
      const list = await api<Format[]>(`/api/businesses/${biz.id}/formats`);
      setFormats(list);
      setFormatId(f.id);
      notify(
        f.updated
          ? `"${f.name}" formatı güncellendi.`
          : `"${f.name}" formatı kaydedildi. Metin kuralları ve sadakat seviyesini işletme sayfasındaki Formatlar bölümünden ayarlayabilirsin.`,
        "ok"
      );
    } catch (e) {
      notify((e as Error).message, "err");
    }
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
      setDefMsg(`Bu ayarlar "${biz.name}" için varsayılan olarak kaydedildi.`);
    } catch (e) {
      setDefMsg((e as Error).message);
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
              {formats.length > 0 && (
                <label className="field" style={{ flex: 1, minWidth: 200 }}>
                  <span>Format</span>
                  <select value={formatId ?? ""} onChange={(e) => pickFormat(e.target.value ? Number(e.target.value) : null)}>
                    <option value="">Formatsız (serbest ayar)</option>
                    {formats.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </label>
              )}
              <div className="row" style={{ alignSelf: "flex-end" }}>
                {biz && <Link className="btn" href={`/isletmeler/${biz.id}`}>Düzenle</Link>}
                <Link className="btn" href="/isletmeler/yeni">Yeni işletme</Link>
              </div>
            </div>
          </div>

          {biz && (
            <>
              <div className="card">
                <div className="row between" style={{ marginBottom: 10 }}>
                  <h2 style={{ margin: 0 }}>Ürün görselleri</h2>
                  <button className="btn small" onClick={() => setShowImport(true)}>Ürün linkinden ekle</button>
                </div>
                <AssetPicker businessId={biz.id} kind="product" assets={biz.assets} selected={selected} onToggle={toggle} onUploaded={onUploaded} onAssetsChange={setAssets} />
                <div className="muted small" style={{ marginTop: 10 }}>{selected.length} görsel seçili (en fazla 8)</div>
              </div>

              <MannequinSection
                mannequinId={mannequinId}
                setMannequinId={setMannequinId}
                styling={styling}
                setStyling={setStyling}
                selectedProducts={biz.assets.filter((a) => a.kind === "product" && selected.includes(a.id))}
                onAssetChange={(a) => setAssets(biz.assets.map((x) => (x.id === a.id ? a : x)))}
                hideMannequin={!!format}
              />

              <div className="card stack">
                {format && (
                  <div className="stack">
                    <div className="row between">
                      <h2 style={{ margin: 0 }}>Format: {format.name}</h2>
                      <span className={`badge ${format.fidelity === "strict" ? "default" : ""}`}>{FIDELITY.find((f) => f.id === format.fidelity)?.label}</span>
                    </div>
                    <div className="small muted">
                      {[
                        CONTENT_TYPES.find((c) => c.id === format.settings.content_type)?.label,
                        format.settings.aspect,
                        COMPOSITIONS.find((c) => c.id === format.settings.composition)?.label,
                        `metin: ${TEXT_MODES.find((t) => t.id === format.settings.text_mode)?.label ?? ""}${format.settings.text_mode === "system" ? ` (${TEXT_POSITIONS.find((t) => t.id === format.settings.text_position)?.label ?? ""})` : ""}`,
                        format.settings.mannequin_id ? "manken formatta" : "",
                        format.settings.extras?.ribbon ? `şerit: ${format.settings.extras.ribbon}` : "",
                        format.settings.extras?.frame ? "çerçeve" : "",
                        hasTextRules(format.text_rules) ? "metin kuralları var" : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                    <div className="msg info small">Bu format kilitli: içerik türü, boyut, kompozisyon, metin, logo, iletişim, grafik öğeler ve manken ayarları formattan gelir. Sen yalnızca ürünü, ürünün mankende kullanımını, fiyat/indirimi ve notu seçersin.</div>
                    <div className="grid2">
                      <label className="field">
                        <span>Fiyat (isteğe bağlı)</span>
                        <input value={extras.price ?? ""} onChange={(e) => setExtras({ ...extras, price: e.target.value })} placeholder="Örn: 249,90 TL" />
                      </label>
                      <label className="field">
                        <span>İndirim (isteğe bağlı)</span>
                        <input value={extras.discount ?? ""} onChange={(e) => setExtras({ ...extras, discount: e.target.value })} placeholder="Örn: %30" />
                      </label>
                    </div>
                    <div className="row">
                      <button className="btn small" onClick={() => setFormatId(null)}>Formattan çık (ayarlar formda kalır)</button>
                      <Link className="btn small" href={`/isletmeler/${biz.id}#formatlar`}>Formatı düzenle</Link>
                    </div>
                  </div>
                )}
                {!format && (
                  <>
                <div>
                  <h2>İçerik türü</h2>
                  <div className="seg">
                    {CONTENT_TYPES.map((c) => (
                      <button key={c.id} className={contentType === c.id ? "on" : ""} onClick={() => pickType(c.id)}>
                        {c.label}
                        {typeData.examples.some((e) => e.content_type === c.id) && <span className="pill">örnek</span>}
                      </button>
                    ))}
                  </div>
                  {CONTENT_TYPES.find((c) => c.id === contentType) && (
                    <div className="typenote">{CONTENT_TYPES.find((c) => c.id === contentType)!.desc}</div>
                  )}
                  {(() => {
                    const ex = typeData.examples.filter((e) => e.content_type === contentType);
                    const g = typeData.guides.find((x) => x.content_type === contentType && x.guide.trim());
                    if (!ex.length && !g) return null;
                    return (
                      <div className="typeref">
                        <div className="small">
                          <strong>Bu işletmenin örnekleri:</strong> {ex.length} örnek{g ? " · rehber hazır (plana eklenir)" : " · rehber yok – işletme sayfasından “Analiz et”"}
                          {guideNote && <span className="muted"> · {guideNote}</span>}
                        </div>
                        {ex.length > 0 && (
                          <div className="refchips">
                            <button type="button" className={typeRef === "auto" ? "on" : ""} onClick={() => setTypeRef("auto")}>Otomatik</button>
                            {ex.map((e, i) => (
                              <button type="button" key={e.id} className={typeRef === String(e.id) ? "on" : ""} onClick={() => setTypeRef(String(e.id))} title={`Örnek ${i + 1}`}>
                                <img src={fileUrl(e.file)} alt="" />
                              </button>
                            ))}
                            <button type="button" className={typeRef === "none" ? "on" : ""} onClick={() => setTypeRef("none")}>Örnek gönderme</button>
                          </div>
                        )}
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
                    {!format && <button className="btn small" onClick={saveFormat}>Format olarak kaydet</button>}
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
