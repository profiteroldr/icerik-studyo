"use client";
import { ask } from "./Dialogs";
import { useEffect, useState } from "react";
import { api, fileUrl } from "./api";
import type { Format, TextRules, TypeData } from "./types";
import { ASPECTS, COMPOSITIONS, CONTENT_TYPES, FIDELITY, TEXT_MODES, TEXT_POSITIONS } from "@/lib/content";

type Draft = {
  name: string;
  fidelity: string;
  strict_retry: boolean;
  example_id: number | null;
  rules: { headline_template: string; headline_max_words: string; headline_upper: boolean; subtext_max_words: string; cta_options: string; caption_structure: string; fixed_hashtags: string };
};

function toDraft(f: Format): Draft {
  const r = f.text_rules ?? {};
  return {
    name: f.name,
    fidelity: f.fidelity,
    strict_retry: !!f.strict_retry,
    example_id: f.settings.example_id ?? null,
    rules: {
      headline_template: r.headline_template ?? "",
      headline_max_words: r.headline_max_words ? String(r.headline_max_words) : "",
      headline_upper: !!r.headline_upper,
      subtext_max_words: r.subtext_max_words ? String(r.subtext_max_words) : "",
      cta_options: (r.cta_options ?? []).join(", "),
      caption_structure: r.caption_structure ?? "",
      fixed_hashtags: (r.fixed_hashtags ?? []).join(" "),
    },
  };
}

function rulesOut(d: Draft["rules"]): TextRules {
  return {
    headline_template: d.headline_template,
    headline_max_words: Number(d.headline_max_words) || undefined,
    headline_upper: d.headline_upper,
    subtext_max_words: Number(d.subtext_max_words) || undefined,
    cta_options: d.cta_options.split(",").map((x) => x.trim()).filter(Boolean),
    caption_structure: d.caption_structure,
    fixed_hashtags: d.fixed_hashtags.split(/[\s,]+/).filter(Boolean),
  };
}

const label = <T extends { id: string; label: string }>(list: readonly T[], id: string) => list.find((x) => x.id === id)?.label ?? id;

/** Business page: saved formats – fidelity, strict example, text rules. Settings come from İçerik Üret. */
export default function FormatsCard({ businessId }: { businessId: number }) {
  const [list, setList] = useState<Format[]>([]);
  const [types, setTypes] = useState<TypeData>({ examples: [], guides: [] });
  const [openId, setOpenId] = useState<number | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);

  useEffect(() => {
    api<Format[]>(`/api/businesses/${businessId}/formats`).then(setList).catch(() => {});
    api<TypeData>(`/api/businesses/${businessId}/type-examples`).then(setTypes).catch(() => {});
  }, [businessId]);

  const open = list.find((f) => f.id === openId) ?? null;
  function toggle(f: Format) {
    setMsg(null);
    if (openId === f.id) {
      setOpenId(null);
      setDraft(null);
    } else {
      setOpenId(f.id);
      setDraft(toDraft(f));
    }
  }

  async function save() {
    if (!open || !draft) return;
    try {
      const f = await api<Format>(`/api/formats/${open.id}`, {
        method: "PUT",
        body: { name: draft.name, fidelity: draft.fidelity, strict_retry: draft.strict_retry, example_id: draft.example_id, text_rules: rulesOut(draft.rules) },
      });
      setList((l) => l.map((x) => (x.id === f.id ? f : x)));
      setDraft(toDraft(f));
      setMsg({ t: "ok", m: "Format kaydedildi." });
    } catch (e) {
      setMsg({ t: "err", m: (e as Error).message });
    }
  }

  async function remove(f: Format) {
    if (!(await ask(`"${f.name}" formatı silinsin mi? Arşivdeki içerikler etkilenmez.`, { danger: true }))) return;
    await api(`/api/formats/${f.id}`, { method: "DELETE" });
    setList((l) => l.filter((x) => x.id !== f.id));
    setOpenId(null);
    setDraft(null);
  }

  const R = draft?.rules;
  const setR = (patch: Partial<Draft["rules"]>) => draft && setDraft({ ...draft, rules: { ...draft.rules, ...patch } });
  const examples = open ? types.examples.filter((e) => e.content_type === open.settings.content_type) : [];

  return (
    <div className="card stack" id="formatlar">
      <h2 style={{ margin: 0 }}>Formatlar</h2>
      <div className="muted small">
        Format; içerik türü, boyut, kompozisyon, metin, logo, iletişim, grafik öğeler ve manken ayarlarını kilitler. Yeni format oluşturmak için İçerik Üret sayfasında ayarları yapıp “Format olarak kaydet”e bas. Burada metin kurallarını ve sadakat seviyesini belirlersin.
      </div>
      {msg && <div className={`msg ${msg.t}`}>{msg.m}</div>}
      {list.length === 0 && <div className="muted small">Henüz format yok.</div>}
      {list.map((f) => (
        <div key={f.id} className="fmt">
          <div className="row between fmt-head" onClick={() => toggle(f)}>
            <div>
              <strong>{f.name}</strong>
              <div className="muted small">
                {label(CONTENT_TYPES, f.settings.content_type)} · {label(ASPECTS, f.settings.aspect)} · {label(COMPOSITIONS, f.settings.composition)} · metin: {label(TEXT_MODES, f.settings.text_mode)}
                {f.settings.text_mode === "system" ? ` (${label(TEXT_POSITIONS, f.settings.text_position)})` : ""}
                {f.settings.mannequin_id ? " · manken" : ""}
              </div>
            </div>
            <span className={`badge ${f.fidelity === "strict" ? "default" : ""}`}>{label(FIDELITY, f.fidelity)}</span>
          </div>

          {openId === f.id && draft && R && (
            <div className="stack fmt-body">
              <label className="field">
                <span>Ad</span>
                <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </label>

              <div>
                <h3>Sadakat seviyesi</h3>
                <div className="stack" style={{ gap: 6 }}>
                  {FIDELITY.map((x) => (
                    <label key={x.id} className="check">
                      <input type="radio" name={`fid-${f.id}`} checked={draft.fidelity === x.id} onChange={() => setDraft({ ...draft, fidelity: x.id })} />
                      <span><strong>{x.label}</strong> <span className="muted small">– {x.desc}</span></span>
                    </label>
                  ))}
                </div>
              </div>

              {draft.fidelity === "strict" && (
                <div className="stack" style={{ gap: 8 }}>
                  <h3 style={{ margin: 0 }}>Format örneği</h3>
                  {examples.length === 0 ? (
                    <div className="msg info small">Bu türün ({label(CONTENT_TYPES, f.settings.content_type)}) örneği yok. Aşağıdaki “İçerik türü örnekleri” bölümünden ekle; Sıkı mod en çok örnek görselle işe yarar.</div>
                  ) : (
                    <div className="refchips">
                      <button type="button" className={!draft.example_id ? "on" : ""} onClick={() => setDraft({ ...draft, example_id: null })}>Otomatik</button>
                      {examples.map((e, i) => (
                        <button type="button" key={e.id} className={draft.example_id === e.id ? "on" : ""} onClick={() => setDraft({ ...draft, example_id: e.id })} title={`Örnek ${i + 1}`}>
                          <img src={fileUrl(e.file)} alt="" />
                        </button>
                      ))}
                    </div>
                  )}
                  <label className="check">
                    <input type="checkbox" checked={draft.strict_retry} onChange={(e) => setDraft({ ...draft, strict_retry: e.target.checked })} />
                    Düzen örneğe uymazsa bir kez otomatik yeniden üret (ek görsel maliyeti olabilir)
                  </label>
                </div>
              )}

              <div>
                <h3>Metin kuralları</h3>
                <div className="stack" style={{ gap: 10 }}>
                  <label className="field">
                    <span>Başlık kalıbı</span>
                    <input value={R.headline_template} onChange={(e) => setR({ headline_template: e.target.value })} placeholder="Örn: {urun} – %{indirim} İndirim" />
                    <span className="muted small" style={{ marginTop: 4, fontWeight: 400 }}>
                      {"{urun}"} ürün adı (yapay zekâ yazar) · {"{indirim}"} ve {"{fiyat}"} içerik üretirken girdiğin değerlerle sistemce doldurulur.
                    </span>
                  </label>
                  <div className="grid3">
                    <label className="field">
                      <span>Başlık en fazla (kelime)</span>
                      <input type="number" min={1} max={12} value={R.headline_max_words} onChange={(e) => setR({ headline_max_words: e.target.value })} placeholder="6" />
                    </label>
                    <label className="field">
                      <span>Destek metni en fazla (kelime)</span>
                      <input type="number" min={1} max={30} value={R.subtext_max_words} onChange={(e) => setR({ subtext_max_words: e.target.value })} placeholder="14" />
                    </label>
                    <label className="check" style={{ alignSelf: "end", paddingBottom: 10 }}>
                      <input type="checkbox" checked={R.headline_upper} onChange={(e) => setR({ headline_upper: e.target.checked })} />
                      Başlık BÜYÜK HARF
                    </label>
                  </div>
                  <label className="field">
                    <span>CTA seçenekleri (virgülle)</span>
                    <input value={R.cta_options} onChange={(e) => setR({ cta_options: e.target.value })} placeholder="Hemen İncele, Sipariş Ver" />
                  </label>
                  <label className="field">
                    <span>Açıklama (caption) yapısı</span>
                    <textarea rows={3} value={R.caption_structure} onChange={(e) => setR({ caption_structure: e.target.value })} placeholder="Örn: 1 giriş cümlesi → 3 madde fayda (✔ ile) → CTA cümlesi → iletişim satırı" />
                  </label>
                  <label className="field">
                    <span>Sabit hashtag’ler (en fazla 4)</span>
                    <input value={R.fixed_hashtags} onChange={(e) => setR({ fixed_hashtags: e.target.value })} placeholder="#e2etekstil #kumaş" />
                  </label>
                </div>
              </div>

              <div className="row between">
                <button className="btn small danger" onClick={() => remove(f)}>Formatı sil</button>
                <button className="btn primary small" onClick={save}>Kaydet</button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
