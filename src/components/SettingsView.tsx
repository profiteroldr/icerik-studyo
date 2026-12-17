"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { CONTENT_TYPES, IMAGE_SIZES, PROVIDER_TYPES, REASONING_LEVELS } from "@/lib/content";

type Provider = { id: number; name: string; type: string; base_url: string; key_masked: string };
type ModelInfo = { id: string; name: string; price?: string };
type Settings = {
  models: { textProviderId: number | null; textModel: string; imageProviderId: number | null; imageModel: string };
  gen: { reasoning: string; sendImages: boolean; imageSize: string };
  prompts: { system: string; types: Record<string, string> };
  defaults: { system: string; types: Record<string, string> };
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
      setMsg({ t: "ok", m: "Sağlayıcı eklendi." });
      reload();
    } catch (e) {
      setMsg({ t: "err", m: (e as Error).message });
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
      setRowMsg((m) => ({ ...m, [id]: { t: "ok", m: "Anahtar güncellendi." } }));
    } catch (e) {
      setRowMsg((m) => ({ ...m, [id]: { t: "err", m: (e as Error).message } }));
    }
  }
  async function remove(id: number) {
    if (!confirm("Sağlayıcı ve kayıtlı anahtarı silinsin mi?")) return;
    await api(`/api/providers/${id}`, { method: "DELETE" });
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

// ---------------- models ----------------

function ModelSelect({
  label,
  kind,
  providers,
  providerId,
  model,
  onChange,
}: {
  label: string;
  kind: "text" | "image";
  providers: Provider[];
  providerId: number | null;
  model: string;
  onChange: (providerId: number | null, model: string) => void;
}) {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [state, setState] = useState("");
  useEffect(() => {
    if (!providerId) {
      setModels([]);
      return;
    }
    setState("Model listesi yükleniyor…");
    api<ModelInfo[]>(`/api/providers/${providerId}/models?kind=${kind}`)
      .then((l) => {
        setModels(l);
        setState(`${l.length} uygun model`);
      })
      .catch((e) => {
        setModels([]);
        setState("Liste alınamadı: " + e.message);
      });
  }, [providerId, kind]);
  const selected = models.find((m) => m.id === model);
  return (
    <div className="stack" style={{ gap: 0 }}>
      <h3>{label}</h3>
      <div className="grid2">
        <label className="field">
          <span>Sağlayıcı</span>
          <select value={providerId ?? ""} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null, "")}>
            <option value="">Seçin</option>
            {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Model</span>
          <input list={`models-${kind}`} value={model} onChange={(e) => onChange(providerId, e.target.value)} placeholder="Listeden seçin veya model kimliğini yazın" className="mono" />
          <datalist id={`models-${kind}`}>
            {models.map((m) => <option key={m.id} value={m.id}>{m.name}{m.price ? ` · ${m.price}` : ""}</option>)}
          </datalist>
        </label>
      </div>
      <div className="muted small" style={{ marginTop: 4 }}>
        {state}
        {selected && <> · {selected.name}{selected.price ? ` · ${selected.price}` : ""}</>}
      </div>
    </div>
  );
}

function Models({ providers, settings, reload }: { providers: Provider[]; settings: Settings; reload: () => void }) {
  const [m, setM] = useState(settings.models);
  const [msg, setMsg] = useState<Msg>(null);
  useEffect(() => setM(settings.models), [settings.models]);
  async function save() {
    try {
      await api("/api/settings", { method: "PUT", body: { models: m } });
      setMsg({ t: "ok", m: "Model ayarları kaydedildi." });
      reload();
    } catch (e) {
      setMsg({ t: "err", m: (e as Error).message });
    }
  }
  return (
    <div className="card stack">
      <h2>Modeller</h2>
      {providers.length === 0 && <div className="msg info">Önce bir API sağlayıcısı ekleyin.</div>}
      <ModelSelect
        label="Metin modeli (görselleri okuyabilen)"
        kind="text"
        providers={providers}
        providerId={m.textProviderId}
        model={m.textModel}
        onChange={(p, id) => setM({ ...m, textProviderId: p, textModel: id })}
      />
      <ModelSelect
        label="Görsel modeli"
        kind="image"
        providers={providers}
        providerId={m.imageProviderId}
        model={m.imageModel}
        onChange={(p, id) => setM({ ...m, imageProviderId: p, imageModel: id })}
      />
      <div className="row">
        <button className="btn primary" onClick={save}>Kaydet</button>
        <Note msg={msg} />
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
      setMsg({ t: "ok", m: "Üretim ayarları kaydedildi." });
      reload();
    } catch (e) {
      setMsg({ t: "err", m: (e as Error).message });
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
      setMsg({ t: "ok", m: "Şablonlar kaydedildi." });
      reload();
    } catch (e) {
      setMsg({ t: "err", m: (e as Error).message });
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
                {t.label}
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
      setMsg({ t: "ok", m: "Hesap bilgileri güncellendi." });
    } catch (e) {
      setMsg({ t: "err", m: (e as Error).message });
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

function Backup() {
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  async function restore(file: File | undefined) {
    if (!file) return;
    if (!confirm("Mevcut tüm veriler silinip yedekteki verilerle değiştirilecek. Devam edilsin mi?")) return;
    setBusy(true);
    setMsg(null);
    try {
      const form = new FormData();
      form.set("file", file);
      await api("/api/backup/restore", { form });
      setMsg({ t: "ok", m: "Yedek geri yüklendi. Yeniden giriş yapmanız gerekebilir." });
      setTimeout(() => (window.location.href = "/"), 1500);
    } catch (e) {
      setMsg({ t: "err", m: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }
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
      <Models providers={providers} settings={settings} reload={reload} />
      <GenSettingsCard settings={settings} reload={reload} />
      <Prompts settings={settings} reload={reload} />
      <Account />
      <Backup />
    </div>
  );
}
