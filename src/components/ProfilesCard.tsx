"use client";
import { ask, notify } from "./Dialogs";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import ModelPicker from "./ModelPicker";
import type { Profile } from "./types";

export type ProviderLite = { id: number; name: string; last_text_model: string; last_image_model: string };

type Draft = {
  id: number | null;
  name: string;
  text_provider_id: number | null;
  text_model: string;
  image_provider_id: number | null;
  image_model: string;
  is_default: boolean;
};

const EMPTY: Draft = { id: null, name: "", text_provider_id: null, text_model: "", image_provider_id: null, image_model: "", is_default: false };

export default function ProfilesCard({ providers, onChanged }: { providers: ProviderLite[]; onChanged?: () => void }) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);

  const load = useCallback(() => {
    api<Profile[]>("/api/profiles").then(setProfiles).catch((e) => notify(e.message, "err"));
  }, []);
  useEffect(load, [load]);

  function edit(p: Profile | null) {
    setMsg(null);
    if (!p) {
      const first = providers[0];
      setDraft({
        ...EMPTY,
        is_default: profiles.length === 0,
        text_provider_id: first?.id ?? null,
        text_model: first?.last_text_model ?? "",
        image_provider_id: first?.id ?? null,
        image_model: first?.last_image_model ?? "",
      });
    } else
      setDraft({
        id: p.id,
        name: p.name,
        text_provider_id: p.text_provider_id,
        text_model: p.text_model,
        image_provider_id: p.image_provider_id,
        image_model: p.image_model,
        is_default: p.is_default,
      });
  }

  // Switching provider brings back the models last used with that provider.
  function pickProvider(kind: "text" | "image", id: number | null) {
    if (!draft) return;
    const pr = providers.find((p) => p.id === id);
    if (kind === "text") setDraft({ ...draft, text_provider_id: id, text_model: pr?.last_text_model ?? "" });
    else setDraft({ ...draft, image_provider_id: id, image_model: pr?.last_image_model ?? "" });
  }

  async function save() {
    if (!draft) return;
    try {
      if (draft.id) await api(`/api/profiles/${draft.id}`, { method: "PUT", body: draft });
      else await api("/api/profiles", { body: draft });
      setDraft(null);
      notify("Profil kaydedildi.", "ok");
      load();
      onChanged?.();
    } catch (e) {
      notify((e as Error).message, "err");
    }
  }

  async function makeDefault(id: number) {
    await api(`/api/profiles/${id}`, { method: "PATCH", body: {} });
    load();
    notify("Varsayılan profil değiştirildi.", "ok");
  }

  async function remove(p: Profile) {
    if (!(await ask(`"${p.name}" profili silinsin mi?`, { danger: true }))) return;
    await api(`/api/profiles/${p.id}`, { method: "DELETE" });
    if (draft?.id === p.id) setDraft(null);
    load();
    notify("Profil silindi.", "ok");
  }

  return (
    <div className="card stack">
      <div className="row between">
        <h2 style={{ margin: 0 }}>Model profilleri</h2>
        <button className="btn small primary" onClick={() => edit(null)} disabled={!providers.length}>+ Yeni profil</button>
      </div>
      {!providers.length && <div className="msg info">Önce bir API sağlayıcısı ekleyin.</div>}
      {profiles.length === 0 && providers.length > 0 && !draft && (
        <div className="msg info">Henüz profil yok. Metin ve görsel modelini birlikte kaydetmek için “Yeni profil” oluşturun.</div>
      )}
      {profiles.length > 0 && (
        <table className="ptable">
          <thead>
            <tr><th>Profil</th><th>Metin modeli</th><th>Görsel modeli</th><th></th></tr>
          </thead>
          <tbody>
            {profiles.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>{p.name}</strong>{" "}
                  {p.is_default && <span className="badge default">Varsayılan</span>}{" "}
                  {p.missing && <span className="badge warn">Eksik</span>}
                </td>
                <td className="small">
                  <div>{p.text_provider_name ?? <span className="muted">sağlayıcı yok</span>}</div>
                  <div className="mono muted">{p.text_model || "—"}</div>
                </td>
                <td className="small">
                  <div>{p.image_provider_name ?? <span className="muted">sağlayıcı yok</span>}</div>
                  <div className="mono muted">{p.image_model || "—"}</div>
                </td>
                <td>
                  <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
                    {!p.is_default && <button className="btn small" onClick={() => makeDefault(p.id)}>Varsayılan yap</button>}
                    <button className="btn small" onClick={() => edit(p)}>Düzenle</button>
                    <button className="btn small danger" onClick={() => remove(p)}>Sil</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {draft && (
        <div className="card" style={{ background: "#fafbfc" }}>
          <h3>{draft.id ? "Profili düzenle" : "Yeni profil"}</h3>
          <div className="grid2">
            <label className="field">
              <span>Profil adı</span>
              <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Örn: G1 – Ekonomik" />
            </label>
            <label className="check" style={{ alignSelf: "end", paddingBottom: 8 }}>
              <input type="checkbox" checked={draft.is_default} onChange={(e) => setDraft({ ...draft, is_default: e.target.checked })} />
              Varsayılan profil olsun
            </label>
          </div>

          <h3 style={{ marginTop: 16 }}>Metin modeli (görselleri okuyabilen)</h3>
          <div className="grid2">
            <label className="field">
              <span>Sağlayıcı</span>
              <select value={draft.text_provider_id ?? ""} onChange={(e) => pickProvider("text", e.target.value ? Number(e.target.value) : null)}>
                <option value="">Seçin</option>
                {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <div className="field">
              <span style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}>Model</span>
              <ModelPicker providerId={draft.text_provider_id} kind="text" value={draft.text_model} onChange={(v) => setDraft({ ...draft, text_model: v })} />
            </div>
          </div>

          <h3 style={{ marginTop: 16 }}>Görsel modeli</h3>
          <div className="grid2">
            <label className="field">
              <span>Sağlayıcı</span>
              <select value={draft.image_provider_id ?? ""} onChange={(e) => pickProvider("image", e.target.value ? Number(e.target.value) : null)}>
                <option value="">Seçin</option>
                {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <div className="field">
              <span style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}>Model</span>
              <ModelPicker providerId={draft.image_provider_id} kind="image" value={draft.image_model} onChange={(v) => setDraft({ ...draft, image_model: v })} />
            </div>
          </div>

          <div className="row" style={{ marginTop: 16 }}>
            <button className="btn primary" onClick={save}>Kaydet</button>
            <button className="btn" onClick={() => setDraft(null)}>Vazgeç</button>
          </div>
        </div>
      )}
      {msg && <div className={`msg ${msg.t}`}>{msg.m}</div>}
    </div>
  );
}
