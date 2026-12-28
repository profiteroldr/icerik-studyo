"use client";
import { ask, notify } from "./Dialogs";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./api";
import AssetPicker from "./AssetPicker";
import FormatsCard from "./FormatsCard";
import ImportModal from "./ImportModal";
import type { Asset, Business } from "./types";
import { LOGO_POSITIONS } from "@/lib/content";

type Form = Omit<Business, "id" | "assets" | "job_count" | "logo_file" | "logo_asset_id"> & { logo_asset_id: number | null };

const EMPTY: Form = {
  name: "",
  sector: "",
  description: "",
  phone: "",
  email: "",
  instagram: "",
  website: "",
  address: "",
  colors: [],
  tone: "",
  audience: "",
  avoid: "",
  logo_asset_id: null,
  logo_position: "sag-ust",
  font: "montserrat",
  style_summary: "",
  sector_id: "genel",
  use_mannequin: 0,
  use_patterns: 0,
};

type SectorInfo = { id: string; name: string; use_mannequin: number; use_patterns: number; categories: string[] };

const DEF_LABELS: Record<string, string> = {
  content_type: "Tür",
  aspect: "Boyut",
  text_mode: "Metin",
  text_position: "Konum",
  logo_mode: "Logo",
  contact_mode: "İletişim",
  profile_id: "Profil no",
  auto_approve: "Planı atla",
  composition: "Kompozisyon",
};

type FontInfo = { id: string; label: string; head: string; body: string };

const TONES = ["Samimi", "Kurumsal", "Premium / lüks", "Enerjik", "Sade ve minimal", "Esprili", "Güven veren"];

export default function BusinessEditor({ id }: { id: number | null }) {
  const router = useRouter();
  const [form, setForm] = useState<Form>(EMPTY);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loaded, setLoaded] = useState(id === null);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [fonts, setFonts] = useState<FontInfo[]>([]);
  const [styleBusy, setStyleBusy] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [sectors, setSectors] = useState<SectorInfo[]>([]);

  useEffect(() => {
    api<{ fonts: FontInfo[] }>("/api/settings").then((s) => setFonts(s.fonts)).catch(() => {});
    api<SectorInfo[]>("/api/sectors").then(setSectors).catch(() => {});
  }, []);

  useEffect(() => {
    if (id === null) return;
    api<Business & { assets: Asset[] }>(`/api/businesses/${id}`)
      .then((b) => {
        const { assets: a, ...rest } = b;
        setForm({ ...EMPTY, ...rest });
        setAssets(a);
        setLoaded(true);
      })
      .catch((e) => notify(e.message, "err"));
  }, [id]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      if (id === null) {
        const r = await api<{ id: number }>("/api/businesses", { body: form });
        router.replace(`/isletmeler/${r.id}?yeni=1`);
        return;
      }
      await api(`/api/businesses/${id}`, { method: "PUT", body: form });
      notify("İşletme bilgileri kaydedildi.", "ok");
    } catch (e) {
      notify((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!(await ask(`"${form.name}" ve tüm görselleri/içerikleri kalıcı olarak silinsin mi?`, { danger: true }))) return;
    await api(`/api/businesses/${id}`, { method: "DELETE" });
    notify("İşletme silindi.", "ok");
    router.replace("/isletmeler");
  }

  async function setDefaultLogo(aid: number) {
    set("logo_asset_id", aid);
    await api(`/api/businesses/${id}`, { method: "PUT", body: { logo_asset_id: aid } })
      .then(() => notify("Varsayılan logo değiştirildi.", "ok"))
      .catch((e) => notify((e as Error).message, "err"));
  }

  async function deleteAsset(aid: number) {
    try {
      await api(`/api/assets/${aid}`, { method: "DELETE" });
      setAssets((a) => a.filter((x) => x.id !== aid));
      notify("Görsel silindi.", "ok");
      if (form.logo_asset_id === aid) set("logo_asset_id", null);
    } catch (e) {
      notify((e as Error).message, "err");
    }
  }

  function onUploaded(created: Asset[]) {
    setAssets((a) => [...created, ...a]);
    if (created[0]?.kind === "logo" && !form.logo_asset_id) set("logo_asset_id", created[0].id);
  }

  if (!loaded) return <div className="muted">{msg?.m ?? "Yükleniyor…"}</div>;

  const text = (k: keyof Form, label: string, ph = "") => (
    <label className="field">
      <span>{label}</span>
      <input value={form[k] as string} onChange={(e) => set(k, e.target.value as never)} placeholder={ph} />
    </label>
  );

  return (
    <div style={{ maxWidth: 900 }}>
      <div className="row between" style={{ marginBottom: 20 }}>
        <h1 style={{ margin: 0 }}>{id === null ? "Yeni işletme" : form.name || "İşletme"}</h1>
        <div className="row">
          {id !== null && <button className="btn danger" onClick={remove}>Sil</button>}
          <button className="btn primary" onClick={save} disabled={busy}>{id === null ? "Oluştur" : "Kaydet"}</button>
        </div>
      </div>
      {msg && <div className={`msg ${msg.t}`} style={{ marginBottom: 16 }}>{msg.m}</div>}

      <div className="card stack">
        <h2>Temel bilgiler</h2>
        <div className="grid2">
          {text("name", "İşletme adı *")}
          {text("sector", "Ne iş yapıyor?", "Örn: kumaş toptan ve perakende")}
        </div>
        <div className="grid2">
          <label className="field">
            <span>Sektör şablonu</span>
            <select
              value={form.sector_id}
              onChange={(e) => {
                const sc = sectors.find((x) => x.id === e.target.value);
                setForm((f) => ({ ...f, sector_id: e.target.value, use_mannequin: sc?.use_mannequin ?? f.use_mannequin, use_patterns: sc?.use_patterns ?? f.use_patterns }));
              }}
            >
              {sectors.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
            <span className="muted small" style={{ fontWeight: 400, marginTop: 4 }}>
              Ürün kategorilerini ve yapay zekâya gidecek sektör talimatlarını belirler. Şablonlar Ayarlar → Sektörler'den düzenlenir.
            </span>
          </label>
          <div className="field">
            <span>İçerik Üret'te görünecek bölümler</span>
            <label className="check">
              <input type="checkbox" checked={!!form.use_mannequin} onChange={(e) => set("use_mannequin", e.target.checked ? 1 : 0)} />
              <span>Manken (ürünü manken üzerinde gösterme)</span>
            </label>
            <label className="check">
              <input type="checkbox" checked={!!form.use_patterns} disabled={!form.use_mannequin} onChange={(e) => set("use_patterns", e.target.checked ? 1 : 0)} />
              <span>Kalıp (kumaştan kalıba göre dikilmiş kıyafet)</span>
            </label>
          </div>
        </div>
        <label className="field">
          <span>Hizmet / ürünler hakkında kısa bilgi</span>
          <textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={3} />
        </label>
      </div>

      <div className="card stack">
        <h2>İletişim</h2>
        <div className="grid2">
          {text("phone", "Telefon")}
          {text("email", "E-posta")}
          {text("instagram", "Instagram kullanıcı adı", "@kullaniciadi")}
          {text("website", "Web sitesi")}
        </div>
        {text("address", "Adres")}
      </div>

      <div className="card stack">
        <h2>Marka kimliği</h2>
        <div>
          <label className="field"><span>Marka renkleri (HEX)</span></label>
          <div className="colors">
            {form.colors.map((c, i) => (
              <div className="color" key={i}>
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(c) ? c : "#000000"}
                  onChange={(e) => set("colors", form.colors.map((x, j) => (j === i ? e.target.value.toUpperCase() : x)))}
                />
                <input
                  type="text"
                  value={c}
                  onChange={(e) => set("colors", form.colors.map((x, j) => (j === i ? e.target.value : x)))}
                />
                <button title="Kaldır" onClick={() => set("colors", form.colors.filter((_, j) => j !== i))}>×</button>
              </div>
            ))}
            {form.colors.length < 6 && (
              <button className="btn small" onClick={() => set("colors", [...form.colors, "#000000"])}>+ Renk</button>
            )}
          </div>
          <div className="muted small" style={{ marginTop: 6 }}>İlk renk, iletişim şeridinin rengi olarak da kullanılır.</div>
        </div>
        <div className="grid2">
          <label className="field">
            <span>Ses tonu</span>
            <input list="tones" value={form.tone} onChange={(e) => set("tone", e.target.value)} />
            <datalist id="tones">{TONES.map((t) => <option key={t} value={t} />)}</datalist>
          </label>
          {text("audience", "Hedef kitle", "Örn: 25-45 yaş kadın, butik sahipleri")}
        </div>
        <label className="field">
          <span>Kullanılmayacaklar</span>
          <textarea value={form.avoid} onChange={(e) => set("avoid", e.target.value)} rows={2} placeholder="Örn: kırmızı renk, &quot;ucuz&quot; kelimesi, emoji" />
        </label>
      </div>

      {id !== null && form.defaults && Object.keys(form.defaults).length > 0 && (
        <div className="card stack">
          <div className="row between">
            <h2 style={{ margin: 0 }}>Varsayılan üretim ayarları</h2>
            <button
              className="btn small"
              onClick={async () => {
                await api(`/api/businesses/${id}`, { method: "PUT", body: { defaults: {} } });
                set("defaults", {});
                notify("Varsayılan üretim ayarları temizlendi.", "ok");
              }}
            >
              Temizle
            </button>
          </div>
          <div className="muted small">
            İçerik Üret ekranında “Bu ayarları işletme varsayılanı yap” ile kaydedildi. İşletme seçildiğinde form bu ayarlarla dolar:{" "}
            {Object.entries(form.defaults)
              .map(([k, v]) => `${DEF_LABELS[k] ?? k}: ${typeof v === "boolean" ? (v ? "evet" : "hayır") : v}`)
              .join(" · ")}
          </div>
        </div>
      )}

      {id !== null && (
        <div className="card stack">
          <div className="row between">
            <h2 style={{ margin: 0 }}>Marka stili</h2>
            <button
              className="btn small"
              disabled={styleBusy || !assets.some((a) => a.kind === "style")}
              onClick={async () => {
                setStyleBusy(true);
                try {
                  const r = await api<{ style_summary: string }>(`/api/businesses/${id}/style`, { method: "POST" });
                  set("style_summary", r.style_summary);
                  notify("Stil özeti çıkarıldı. İstersen düzenleyip Kaydet'e bas.", "ok");
                } catch (e) {
                  notify((e as Error).message, "err");
                } finally {
                  setStyleBusy(false);
                }
              }}
            >
              {styleBusy ? "Analiz ediliyor…" : "Stil özeti çıkar"}
            </button>
          </div>
          <div className="muted small">Beğendiğin 2–3 paylaşımı yükle. Yapay zekâ bir kez ortak stili özetler; özet her üretimde kısa metin olarak kullanılır. En son yüklenen örnek görsel modeline stil referansı olarak da gider (Ayarlar'dan kapatılabilir).</div>
          <AssetPicker businessId={id} kind="style" assets={assets} onUploaded={onUploaded} onDelete={deleteAsset} onAssetsChange={setAssets} />
          <label className="field">
            <span>Stil özeti</span>
            <textarea rows={3} value={form.style_summary} onChange={(e) => set("style_summary", e.target.value)} placeholder="Örn: Sıcak bej tonlar, yumuşak gün ışığı, sade arka plan, bol boşluk, premium ve sakin atmosfer." />
          </label>
        </div>
      )}

      {id !== null && <FormatsCard businessId={id} />}

      <div className="card stack">
        <h2>Yazı tipi</h2>
        <div className="grid2" style={{ alignItems: "end" }}>
          <label className="field">
            <span>Sistemin bastığı metinlerde kullanılır</span>
            <select value={form.font} onChange={(e) => set("font", e.target.value)}>
              {fonts.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
          </label>
          {(() => {
            const f = fonts.find((x) => x.id === form.font);
            if (!f) return <div />;
            return (
              <div className="fontprev">
                <style>{`@font-face{font-family:"prev-${f.id}-h";src:url(/api/fonts/${f.head})}@font-face{font-family:"prev-${f.id}-b";src:url(/api/fonts/${f.body})}`}</style>
                <div style={{ fontFamily: `"prev-${f.id}-h"` }}>Yeni Sezon Şıklığı</div>
                <div style={{ fontFamily: `"prev-${f.id}-b"`, fontSize: 15 }}>Doğal dokular, güçlü renkler – İncele</div>
              </div>
            );
          })()}
        </div>
      </div>

      <div className="card stack">
        <h2>Logo</h2>
        {id === null ? (
          <div className="muted">Logo ve görselleri işletmeyi oluşturduktan sonra yükleyebilirsiniz.</div>
        ) : (
          <>
            <AssetPicker
              businessId={id}
              kind="logo"
              assets={assets}
              onUploaded={onUploaded}
              onDelete={deleteAsset}
              defaultId={form.logo_asset_id}
              onSetDefault={setDefaultLogo}
              onAssetsChange={setAssets}
            />
            <label className="field" style={{ maxWidth: 260 }}>
              <span>Logo konumu (sistem yerleştirdiğinde)</span>
              <select value={form.logo_position} onChange={(e) => set("logo_position", e.target.value)}>
                {LOGO_POSITIONS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            </label>
          </>
        )}
      </div>

      {id !== null && (
        <div className="card stack">
          <div className="row between">
            <h2 style={{ margin: 0 }}>Görsel kütüphanesi</h2>
            <button className="btn small" onClick={() => setShowImport(true)}>Ürün linkinden ekle</button>
            {assets.some((a) => a.kind !== "logo" && !a.description.trim() && a.analysis_status !== "pending") && (
              <button
                className="btn small"
                onClick={async () => {
                  try {
                    await api(`/api/businesses/${id}/analyze`, { method: "POST" });
                    setAssets((list) => list.map((a) => (a.kind !== "logo" && !a.description.trim() ? { ...a, analysis_status: "pending" } : a)));
                  } catch (e) {
                    notify((e as Error).message, "err");
                  }
                }}
              >
                Tanımı olmayanları analiz et
              </button>
            )}
          </div>
          <h3>Ürün</h3>
          <div className="muted small">Görsele tıklayarak yapay zekânın kullanacağı tanımı görebilir ve düzeltebilirsin. Tanımı olan görseller metin modeline görsel yerine yazı olarak gider (daha ucuz).</div>
          <AssetPicker
            businessId={id}
            kind="product"
            assets={assets}
            onUploaded={onUploaded}
            onDelete={deleteAsset}
            onAssetsChange={setAssets}
            useMannequin={!!form.use_mannequin}
            usePatterns={!!form.use_patterns}
            categories={sectors.find((x) => x.id === form.sector_id)?.categories ?? []}
          />
          <div className="muted small">Kişi içeren görseller için <a href="/mankenler">Mankenler</a> bölümünü kullan.</div>
        </div>
      )}

      <div className="row" style={{ marginTop: 16, justifyContent: "flex-end" }}>
        <button className="btn primary" onClick={save} disabled={busy}>{id === null ? "Oluştur" : "Kaydet"}</button>
      </div>
      {showImport && id !== null && (
        <ImportModal
          businessId={id}
          onClose={() => setShowImport(false)}
          onDone={(r) => {
            onUploaded(r.assets);
            setShowImport(false);
          }}
        />
      )}
    </div>
  );
}
