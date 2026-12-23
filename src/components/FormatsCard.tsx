"use client";
import { useEffect, useRef, useState } from "react";
import { api, fileUrl } from "./api";
import { ask, notify } from "./Dialogs";
import type { Format } from "./types";
import { ASPECTS, COMPOSITIONS, CONTENT_GROUPS, contentTypeDisplay, PANEL_SIDES, TEXT_POSITIONS } from "@/lib/content";

const lbl = <T extends { id: string; label: string }>(list: readonly T[], id: string) => list.find((x) => x.id === id)?.label ?? id;

/** Business page: formats = example posts. Upload → analyzed once → pick it in İçerik Üret. */
export default function FormatsCard({ businessId }: { businessId: number }) {
  const [list, setList] = useState<Format[]>([]);
  const [edit, setEdit] = useState<Format | null>(null);
  const [busy, setBusy] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const load = () => api<Format[]>(`/api/businesses/${businessId}/formats`).then(setList).catch(() => {});
  useEffect(() => {
    load();
  }, [businessId]);
  // Poll while analyses are running.
  const pending = list.some((f) => f.status === "pending");
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [pending]);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy("upload");
    try {
      const form = new FormData();
      for (const f of Array.from(files)) form.append("files", f);
      setList(await api<Format[]>(`/api/businesses/${businessId}/formats`, { form }));
      notify("Formatlar yüklendi, inceleniyor…", "info");
    } catch (e) {
      notify((e as Error).message, "err");
    } finally {
      setBusy("");
      if (input.current) input.current.value = "";
    }
  }

  async function save() {
    if (!edit) return;
    setBusy("save");
    try {
      const f = await api<Format>(`/api/formats/${edit.id}`, { method: "PUT", body: edit });
      setList((l) => l.map((x) => (x.id === f.id ? f : x)));
      setEdit(null);
      notify("Format kaydedildi.", "ok");
    } catch (e) {
      notify((e as Error).message, "err");
    } finally {
      setBusy("");
    }
  }

  async function reanalyze() {
    if (!edit) return;
    setBusy("analyze");
    try {
      const f = await api<Format>(`/api/formats/${edit.id}/analyze`, { method: "POST" });
      setList((l) => l.map((x) => (x.id === f.id ? f : x)));
      setEdit(f);
      notify("Format yeniden incelendi.", "ok");
    } catch (e) {
      notify((e as Error).message, "err");
    } finally {
      setBusy("");
    }
  }

  async function remove(f: Format) {
    if (!(await ask(`"${f.name}" formatı silinsin mi? Bu formatla üretilmiş içerikler arşivde kalır.`, { danger: true }))) return;
    await api(`/api/formats/${f.id}`, { method: "DELETE" });
    setList((l) => l.filter((x) => x.id !== f.id));
    if (edit?.id === f.id) setEdit(null);
    notify("Format silindi.", "ok");
  }

  return (
    <div className="card stack" id="formatlar">
      <div className="row between">
        <h2 style={{ margin: 0 }}>Formatlar</h2>
        <label className="btn primary small">
          {busy === "upload" ? "Yükleniyor…" : "+ Örnek içerik yükle"}
          <input ref={input} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={(e) => upload(e.target.files)} disabled={!!busy} />
        </label>
      </div>
      <div className="muted small">
        Bu işletme için beğendiğin örnek paylaşımları yükle; her biri bir format olur. Sistem her örneğe bir kez bakıp düzenini ve yazı tarzını çıkarır. İçerik Üret’te formatı seçtiğinde yeni içerik aynı düzende üretilir.
      </div>

      {list.length === 0 && <div className="muted small">Henüz format yok.</div>}
      <div className="fmtgrid">
        {list.map((f) => (
          <div key={f.id} className={`fmtitem ${edit?.id === f.id ? "sel" : ""}`} onClick={() => setEdit(f)}>
            <img src={fileUrl(f.file)} alt="" />
            <strong className="small">{f.name}{f.full_design ? <em className="fmtbadge" style={{ marginLeft: 6 }}>{f.design_mode === "system" ? "Tam tasarım · panel" : "Tam tasarım"}</em> : null}</strong>
            <div className="muted small">
              {f.status === "pending" ? "İnceleniyor…" : f.status === "failed" ? "İncelenemedi – yeniden dene" : `${contentTypeDisplay(f.content_type)} · ${f.aspect}`}
            </div>
          </div>
        ))}
      </div>

      {edit && (
        <div className="fmtedit stack">
          <div className="row between">
            <h3 style={{ margin: 0 }}>{edit.name}</h3>
            <button className="btn small" onClick={() => setEdit(null)}>Kapat</button>
          </div>
          <div className="grid2">
            <label className="field">
              <span>Ad</span>
              <input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            </label>
            <label className="field">
              <span>İçerik amacı</span>
              <select value={edit.content_type} onChange={(e) => setEdit({ ...edit, content_type: e.target.value })}>
                {CONTENT_GROUPS.map((g) => (
                  <optgroup key={g.id} label={g.label}>
                    {g.subs.map((x) => <option key={x.type} value={x.type}>{contentTypeDisplay(x.type)}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Boyut</span>
              <select value={edit.aspect} onChange={(e) => setEdit({ ...edit, aspect: e.target.value })}>
                {ASPECTS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Yazı konumu</span>
              <select value={edit.text_position} onChange={(e) => setEdit({ ...edit, text_position: e.target.value })}>
                {TEXT_POSITIONS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            </label>
          </div>
          <label className="field">
            <span>Kompozisyon</span>
            <select value={edit.composition} onChange={(e) => setEdit({ ...edit, composition: e.target.value })}>
              {COMPOSITIONS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
          <label className="check">
            <input type="checkbox" checked={!!edit.full_design} onChange={(e) => setEdit({ ...edit, full_design: e.target.checked ? 1 : 0 })} />
            <span>
              <strong>Tam tasarım</strong>{" "}
              <span className="muted small">– örnekteki gibi başlık, ikonlu maddeler, buton ve logo içeren bir tasarım çıkar (grafik ağırlıklı örnekler için). Kapalıysa yalnızca fotoğrafın düzeni alınır, yazıları sistem basar.</span>
            </span>
          </label>
          {!!edit.full_design && (
            <div className="field">
              <span>Tasarımın yazılarını kim yapsın?</span>
              <div className="seg">
                <button type="button" className={edit.design_mode !== "system" ? "on" : ""} onClick={() => setEdit({ ...edit, design_mode: "ai" })}>
                  Yapay zekâ (örneğe en yakın)
                </button>
                <button type="button" className={edit.design_mode === "system" ? "on" : ""} onClick={() => setEdit({ ...edit, design_mode: "system" })}>
                  Sistem – yazı paneli (hatasız)
                </button>
              </div>
              <span className="muted small" style={{ fontWeight: 400 }}>
                {edit.design_mode === "system"
                  ? "Yapay zekâ yalnızca fotoğraf/arka plan kısmını üretir; logo, başlık, maddeler, buton ve iletişim sistemin yazı panelinde basılır. Yazım hatası olmaz."
                  : "Yapay zekâ tüm tasarımı yazılarıyla birlikte yapar; örneğe en çok benzeyen sonuç, ancak nadiren harf hatası olabilir."}
              </span>
              {edit.design_mode === "system" && (
                <label className="field" style={{ marginTop: 6 }}>
                  <span>Yazı paneli</span>
                  <select value={edit.panel_side} onChange={(e) => setEdit({ ...edit, panel_side: e.target.value })}>
                    {PANEL_SIDES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                </label>
              )}
            </div>
          )}
          <label className="field">
            <span>Format özeti (sistemin çıkardığı; istersen düzelt ya da kural ekle)</span>
            <textarea
              rows={4}
              value={edit.summary}
              onChange={(e) => setEdit({ ...edit, summary: e.target.value })}
              placeholder="Örn: Ürün ortada büyük, bej düz fon; üstte 3-4 kelimelik büyük harf başlık; sol üstte kırmızı indirim rozeti. Sabit hashtag: #e2etekstil"
            />
          </label>
          <div className="row between">
            <div className="row" style={{ gap: 6 }}>
              <button className="btn small danger" onClick={() => remove(edit)} disabled={!!busy}>Sil</button>
              <button className="btn small" onClick={reanalyze} disabled={!!busy}>{busy === "analyze" ? "İnceleniyor…" : "Yeniden incele"}</button>
            </div>
            <button className="btn primary small" onClick={save} disabled={!!busy}>Kaydet</button>
          </div>
        </div>
      )}
    </div>
  );
}
