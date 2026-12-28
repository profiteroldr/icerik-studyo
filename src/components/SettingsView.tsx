"use client";
import { ask, notify } from "./Dialogs";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import ProfilesCard from "./ProfilesCard";
import SectorsCard from "./SectorsCard";
import { CONTENT_TYPES, contentTypeDisplay, IMAGE_SIZES, PROVIDER_TYPES, REASONING_LEVELS } from "@/lib/content";

type Provider = { id: number; name: string; type: string; base_url: string; key_masked: string; last_text_model: string; last_image_model: string };
type Settings = {
  models: { textProviderId: number | null; textModel: string; imageProviderId: number | null; imageModel: string };
  gen: { reasoning: string; sendImages: boolean; imageSize: string; qc: boolean; enhance: boolean; styleImage: boolean; formatRetry: boolean };
  prompts: { system: string; types: Record<string, string> };
  mannequinPrompts: Record<string, string>;
  defaults: { system: string; types: Record<string, string>; mannequin: Record<string, string> };
};
type Msg = { t: "ok" | "err"; m: string } | null;

function Note({ msg }: { msg: Msg }) {
  return msg ? <div className={`msg ${msg.t}`}>{msg.m}</div> : null;
}

// ---------------- providers ----------------

function Providers({ providers, reload }: { providers: Provider[]; reload: () => void }) {
  const [type, setType] = useState("openrouter");
  const [name, setName] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [key, setKey] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [rowMsg, setRowMsg] = useState<Record<number, Msg>>({});
  const [editing, setEditing] = useState<number | null>(null);
  const [newKey, setNewKey] = useState("");

  const def = PROVIDER_TYPES.find((p) => p.id === type)!;

  async function add() {
    setMsg(null);
    try {
      await api("/api/providers", { body: { type, name, base_url: baseUrl, api_key: key } });
      setName("");
      setBaseUrl("");
      setKey("");
      notify("Sağlayıcı eklendi.", "ok");
      reload();
    } catch (e) {
      notify((e as Error).message, "err");
    }
  }
  async function test(id: number) {
    setRowMsg((m) => ({ ...m, [id]: { t: "ok", m: "Test ediliyor…" } }));
    const r = await api<{ ok: boolean; message: string }>(`/api/providers/${id}/test`, { method: "POST" }).catch((e) => ({ ok: false, message: e.message }));
    setRowMsg((m) => ({ ...m, [id]: { t: r.ok ? "ok" : "err", m: r.message } }));
  }
  async function updateKey(id: number) {
    try {
      await api(`/api/providers/${id}`, { method: "PATCH", body: { api_key: newKey } });
      setEditing(null);
      setNewKey("");
      reload();
      setRowMsg((m) => ({ ...m, [id]: null }));
      notify("Anahtar güncellendi.", "ok");
    } catch (e) {
      setRowMsg((m) => ({ ...m, [id]: { t: "err", m: (e as Error).message } }));
    }
  }
  async function remove(id: number) {
    if (!(await ask("Sağlayıcı ve kayıtlı anahtarı silinsin mi?", { danger: true }))) return;
    await api(`/api/providers/${id}`, { method: "DELETE" });
    notify("Sağlayıcı silindi.", "ok");
    reload();
  }

  return (
    <div className="card stack">
      <h2>API sağlayıcıları</h2>
      {providers.length > 0 && (
        <table className="providers">
          <thead>
            <tr><th>Ad</th><th>Tür</th><th>Anahtar</th><th></th></tr>
          </thead>
          <tbody>
            {providers.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>{p.name}</strong>
                  <div className="muted small mono">{p.base_url}</div>
                  {rowMsg[p.id] && <div style={{ marginTop: 6 }}><Note msg={rowMsg[p.id]} /></div>}
                  {editing === p.id && (
                    <div className="row" style={{ marginTop: 6 }}>
                      <input type="password" value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder="Yeni API anahtarı" style={{ maxWidth: 280 }} />
                      <button className="btn small primary" onClick={() => updateKey(p.id)} disabled={!newKey.trim()}>Kaydet</button>
                      <button className="btn small" onClick={() => setEditing(null)}>Vazgeç</button>
                    </div>
                  )}
                </td>
                <td>{PROVIDER_TYPES.find((t) => t.id === p.type)?.label ?? p.type}</td>
                <td className="mono">{p.key_masked}</td>
                <td>
                  <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
                    <button className="btn small" onClick={() => test(p.id)}>Test et</button>
                    <button className="btn small" onClick={() => { setEditing(p.id); setNewKey(""); }}>Anahtarı değiştir</button>
                    <button className="btn small danger" onClick={() => remove(p.id)}>Sil</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="card" style={{ background: "#fafbfc" }}>
        <h3>Sağlayıcı ekle</h3>
        <div className="grid2">
          <label className="field">
            <span>Tür</span>
            <select value={type} onChange={(e) => setType(e.target.value)}>
              {PROVIDER_TYPES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Görünen ad</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder={def.label} />
          </label>
          <label className="field">
            <span>API adresi (base URL)</span>
            <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder={def.baseUrl || "https://.../v1"} />
          </label>
          <label className="field">
            <span>API anahtarı</span>
            <input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" />
          </label>
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn primary" onClick={add} disabled={!key.trim()}>Ekle</button>
          <Note msg={msg} />
        </div>
      </div>
    </div>
  );
}

// ---------------- generation ----------------

function GenSettingsCard({ settings, reload }: { settings: Settings; reload: () => void }) {
  const [g, setG] = useState(settings.gen);
  const [msg, setMsg] = useState<Msg>(null);
  useEffect(() => setG(settings.gen), [settings.gen]);
  async function save() {
    try {
      await api("/api/settings", { method: "PUT", body: { gen: g } });
      notify("Üretim ayarları kaydedildi.", "ok");
      reload();
    } catch (e) {
      notify((e as Error).message, "err");
    }
  }
  return (
    <div className="card stack">
      <h2>Üretim ayarları</h2>
      <div className="grid2">
        <label className="field">
          <span>Metin modeli düşünme seviyesi</span>
          <select value={g.reasoning} onChange={(e) => setG({ ...g, reasoning: e.target.value })}>
            {REASONING_LEVELS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Görsel çözünürlüğü</span>
          <select value={g.imageSize} onChange={(e) => setG({ ...g, imageSize: e.target.value })}>
            {IMAGE_SIZES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </label>
      </div>
      <label className="check">
        <input type="checkbox" checked={g.sendImages} onChange={(e) => setG({ ...g, sendImages: e.target.checked })} />
        Tanımı olan görselleri de metin modeline gönder (daha pahalı; tanımlar yetersiz kalırsa aç)
      </label>
      <label className="check">
        <input type="checkbox" checked={g.qc} onChange={(e) => setG({ ...g, qc: e.target.checked })} />
        Otomatik kalite kontrolü (içerik başına ~0,1 sent; sorun bulursa uyarır, yeniden üretmez)
      </label>
      <label className="check">
        <input type="checkbox" checked={g.enhance} onChange={(e) => setG({ ...g, enhance: e.target.checked })} />
        Yüklenen ürün/model görsellerini otomatik iyileştir (kenar kırpma, kontrast – ücretsiz)
      </label>
      <label className="check">
        <input type="checkbox" checked={g.styleImage} onChange={(e) => setG({ ...g, styleImage: e.target.checked })} />
        İşletmenin stil örneğini görsel modeline referans olarak gönder
      </label>
      <label className="check">
        <input type="checkbox" checked={g.formatRetry} onChange={(e) => setG({ ...g, formatRetry: e.target.checked })} />
        Format seçiliyken düzen örneğe uymazsa bir kez otomatik yeniden üret (ek görsel maliyeti olabilir)
      </label>
      <div className="row">
        <button className="btn primary" onClick={save}>Kaydet</button>
        <Note msg={msg} />
      </div>
    </div>
  );
}

// ---------------- prompts ----------------

function Prompts({ settings, reload }: { settings: Settings; reload: () => void }) {
  const [system, setSystem] = useState(settings.prompts.system);
  const [types, setTypes] = useState(settings.prompts.types);
  const [msg, setMsg] = useState<Msg>(null);
  const [open, setOpen] = useState(false);
  async function save() {
    try {
      await api("/api/settings", { method: "PUT", body: { prompts: { system, types } } });
      notify("Şablonlar kaydedildi.", "ok");
      reload();
    } catch (e) {
      notify((e as Error).message, "err");
    }
  }
  return (
    <div className="card stack">
      <div className="row between">
        <h2 style={{ margin: 0 }}>İstem şablonları</h2>
        <button className="btn small" onClick={() => setOpen(!open)}>{open ? "Gizle" : "Düzenle"}</button>
      </div>
      {open && (
        <>
          <label className="field">
            <span className="row between">
              Ana talimat
              <button className="btn small" onClick={() => setSystem(settings.defaults.system)}>Varsayılana dön</button>
            </span>
            <textarea value={system} onChange={(e) => setSystem(e.target.value)} rows={16} className="mono" />
          </label>
          {CONTENT_TYPES.map((t) => (
            <label className="field" key={t.id}>
              <span className="row between">
                {contentTypeDisplay(t.id)}
                <button className="btn small" onClick={() => setTypes({ ...types, [t.id]: settings.defaults.types[t.id] })}>Varsayılana dön</button>
              </span>
              <textarea value={types[t.id] ?? ""} onChange={(e) => setTypes({ ...types, [t.id]: e.target.value })} rows={3} />
            </label>
          ))}
          <div className="row">
            <button className="btn primary" onClick={save}>Kaydet</button>
            <Note msg={msg} />
          </div>
        </>
      )}
    </div>
  );
}

// ---------------- mannequin creation templates ----------------

const MANNEQUIN_TEMPLATE_LABELS: [string, string][] = [
  ["master", "1. Master Model Identity (ana kimlik – [GENDER], [AGE …] gibi alanlar “Manken yarat” formundan doldurulur)"],
  ["turnaround", "2. Full Body Turnaround Sheet (360° vücut)"],
  ["face", "3. Facial Reference Sheet (yüz açıları)"],
  ["expressions", "4. Expression Sheet (ifadeler)"],
];

function MannequinPrompts({ settings, reload }: { settings: Settings; reload: () => void }) {
  const [vals, setVals] = useState(settings.mannequinPrompts);
  const [open, setOpen] = useState(false);
  async function save() {
    try {
      await api("/api/settings", { method: "PUT", body: { mannequinPrompts: vals } });
      notify("Manken yaratma şablonları kaydedildi.", "ok");
      reload();
    } catch (e) {
      notify((e as Error).message, "err");
    }
  }
  return (
    <div className="card stack">
      <div className="row between">
        <h2 style={{ margin: 0 }}>Manken yaratma şablonları</h2>
        <button className="btn small" onClick={() => setOpen(!open)}>{open ? "Gizle" : "Düzenle"}</button>
      </div>
      <div className="muted small">“Manken yarat” bu dört istemi sırayla görsel modeline gönderir; her görsel bir öncekini referans alır.</div>
      {open && (
        <>
          {MANNEQUIN_TEMPLATE_LABELS.map(([k, label]) => (
            <label className="field" key={k}>
              <span className="row between">
                {label}
                <button className="btn small" onClick={() => setVals({ ...vals, [k]: settings.defaults.mannequin[k] })}>Varsayılana dön</button>
              </span>
              <textarea value={vals[k] ?? ""} onChange={(e) => setVals({ ...vals, [k]: e.target.value })} rows={12} className="mono" />
            </label>
          ))}
          <div className="row">
            <button className="btn primary" onClick={save}>Kaydet</button>
          </div>
        </>
      )}
    </div>
  );
}

// ---------------- account & backup ----------------

function Account() {
  const [username, setUsername] = useState("");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  async function save() {
    try {
      await api("/api/auth/password", { body: { username: username || undefined, current, next } });
      setCurrent("");
      setNext("");
      notify("Hesap bilgileri güncellendi.", "ok");
    } catch (e) {
      notify((e as Error).message, "err");
    }
  }
  return (
    <div className="card stack">
      <h2>Hesap</h2>
      <div className="grid3">
        <label className="field"><span>Yeni kullanıcı adı</span><input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Değişmeyecekse boş bırakın" /></label>
        <label className="field"><span>Mevcut şifre</span><input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} /></label>
        <label className="field"><span>Yeni şifre</span><input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" /></label>
      </div>
      <div className="row">
        <button className="btn primary" onClick={save} disabled={!current}>Güncelle</button>
        <Note msg={msg} />
      </div>
    </div>
  );
}

type AutoBackup = { auto: boolean; keep: number; last: string | null; list: { name: string; size: number; created_at: string }[] };

function Backup() {
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  const [ab, setAb] = useState<AutoBackup | null>(null);
  const [abBusy, setAbBusy] = useState(false);
  useEffect(() => {
    api<AutoBackup>("/api/backups").then(setAb).catch(() => {});
  }, []);
  async function saveAuto(patch: Partial<AutoBackup>) {
    try {
      const r = await api<AutoBackup>("/api/backups", { method: "PUT", body: patch });
      setAb(r);
      notify("Otomatik yedek ayarı kaydedildi.", "ok");
    } catch (e) {
      notify((e as Error).message, "err");
    }
  }
  async function backupNow() {
    setAbBusy(true);
    try {
      const r = await api<AutoBackup & { name: string }>("/api/backups", { method: "POST" });
      setAb(r);
      notify(`Yedek alındı: ${r.name}`, "ok");
    } catch (e) {
      notify((e as Error).message, "err");
    } finally {
      setAbBusy(false);
    }
  }
  async function removeBackup(name: string) {
    if (!(await ask(`${name} silinsin mi?`, { danger: true, okLabel: "Sil" }))) return;
    try {
      await api(`/api/backups/${name}`, { method: "DELETE" });
      setAb((x) => (x ? { ...x, list: x.list.filter((b) => b.name !== name) } : x));
      notify("Yedek silindi.", "ok");
    } catch (e) {
      notify((e as Error).message, "err");
    }
  }
  async function restore(file: File | undefined) {
    if (!file) return;
    if (!(await ask("Mevcut tüm veriler silinip yedekteki verilerle değiştirilecek. Devam edilsin mi?", { danger: true, okLabel: "Geri yükle" }))) return;
    setBusy(true);
    setMsg(null);
    try {
      const form = new FormData();
      form.set("file", file);
      await api("/api/backup/restore", { form });
      notify("Yedek geri yüklendi. Yeniden giriş yapmanız gerekebilir.", "ok");
      setTimeout(() => (window.location.href = "/"), 1500);
    } catch (e) {
      notify((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }
  const mb = (n: number) => (n / 1024 / 1024).toFixed(n > 10 * 1024 * 1024 ? 0 : 1) + " MB";
  return (
    <div className="card stack">
      <h2>Yedekleme</h2>
      <div className="row">
        <a className="btn" href="/api/backup">Yedek indir (ZIP)</a>
        <label className="btn">
          {busy ? "Geri yükleniyor…" : "Yedekten geri yükle"}
          <input type="file" accept=".zip" style={{ display: "none" }} onChange={(e) => restore(e.target.files?.[0])} disabled={busy} />
        </label>
      </div>
      <div className="muted small">Yedek; işletmeleri, görselleri, üretilen içerikleri, ayarları ve şifreli API anahtarlarını içerir. Güvenli bir yerde saklayın.</div>
      {ab && (
        <div className="stack" style={{ gap: 8, borderTop: "1px solid var(--line, #e5e5e5)", paddingTop: 12 }}>
          <h3 style={{ margin: 0 }}>Otomatik yedek</h3>
          <div className="row" style={{ gap: 12 }}>
            <label className="check">
              <input type="checkbox" checked={ab.auto} onChange={(e) => saveAuto({ auto: e.target.checked })} />
              <span>Her gün otomatik yedek al</span>
            </label>
            <label className="row small" style={{ gap: 6 }}>
              Son
              <select value={ab.keep} onChange={(e) => saveAuto({ keep: Number(e.target.value) })} style={{ width: 80 }}>
                {[3, 5, 7, 14, 30].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              yedeği sakla
            </label>
            <button className="btn small" onClick={backupNow} disabled={abBusy}>{abBusy ? "Yedekleniyor…" : "Şimdi yedekle"}</button>
          </div>
          <div className="muted small">
            Son yedek: {ab.last ? new Date(ab.last).toLocaleString("tr-TR") : "henüz yok"}. Yedekler sunucudaki veri klasöründe (/data/backups) tutulur; sunucu
            diski bozulursa onlar da gider. Ara ara birini indirip başka bir yerde saklaman önerilir.
          </div>
          {ab.list.length > 0 && (
            <table className="small" style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                {ab.list.map((b) => (
                  <tr key={b.name} style={{ borderTop: "1px solid var(--line, #eee)" }}>
                    <td style={{ padding: "6px 0" }}>{b.name}</td>
                    <td className="muted">{new Date(b.created_at).toLocaleString("tr-TR")}</td>
                    <td className="muted">{mb(b.size)}</td>
                    <td style={{ textAlign: "right" }}>
                      <a className="btn small" href={`/api/backups/${b.name}`}>İndir</a>{" "}
                      <button className="btn small danger" onClick={() => removeBackup(b.name)}>Sil</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      <Note msg={msg} />
    </div>
  );
}

export default function SettingsView() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [err, setErr] = useState("");
  const reload = useCallback(() => {
    api<Provider[]>("/api/providers").then(setProviders).catch((e) => setErr(e.message));
    api<Settings>("/api/settings").then(setSettings).catch((e) => setErr(e.message));
  }, []);
  useEffect(reload, [reload]);
  if (err) return <div className="msg err">{err}</div>;
  if (!settings) return <div className="muted">Yükleniyor…</div>;
  return (
    <div style={{ maxWidth: 960 }}>
      <h1>Ayarlar</h1>
      <Providers providers={providers} reload={reload} />
      <ProfilesCard providers={providers} />
      <GenSettingsCard settings={settings} reload={reload} />
      <Prompts settings={settings} reload={reload} />
      <SectorsCard />
      <MannequinPrompts settings={settings} reload={reload} />
      <Account />
      <Backup />
    </div>
  );
}
