"use client";
import { useEffect, useState } from "react";
import { api } from "./api";
import { ask, askText, notify } from "./Dialogs";

type Sector = {
  id: string;
  name: string;
  use_mannequin: number;
  use_patterns: number;
  categories: string[];
  guide_tr: string;
  guide_en: string;
  builtin: number;
  business_count: number;
};
type Edit = Omit<Sector, "categories"> & { categories: string };

/** Ayarlar → Sektörler (v17): templates that decide sections, product categories and extra AI instructions. */
export default function SectorsCard() {
  const [list, setList] = useState<Sector[]>([]);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [busy, setBusy] = useState(false);
  const load = () => api<Sector[]>("/api/sectors").then(setList).catch((e) => notify(e.message, "err"));
  useEffect(() => {
    load();
  }, []);
  const open = (s: Sector) => setEdit({ ...s, categories: s.categories.join("\n") });

  async function add() {
    const name = await askText("Yeni sektörün adı:", { title: "Yeni sektör", placeholder: "Örn: Kırtasiye", okLabel: "Oluştur" });
    if (!name?.trim()) return;
    try {
      const s = await api<Sector>("/api/sectors", { body: { name, use_mannequin: false, use_patterns: false } });
      notify("Sektör oluşturuldu. Kategorileri ve talimatları doldurabilirsin.", "ok");
      await load();
      open({ ...s, business_count: 0 });
    } catch (e) {
      notify((e as Error).message, "err");
    }
  }
  async function save(reset = false) {
    if (!edit) return;
    if (reset && !(await ask(`"${edit.name}" sektörünün metinleri ve kategorileri ilk hâline döndürülsün mü?`, { okLabel: "Varsayılana döndür" }))) return;
    setBusy(true);
    try {
      const s = await api<Sector>(`/api/sectors/${edit.id}`, {
        method: "PUT",
        body: reset
          ? { reset: true }
          : { ...edit, use_mannequin: !!edit.use_mannequin, use_patterns: !!edit.use_patterns && !!edit.use_mannequin, categories: edit.categories.split("\n") },
      });
      notify(reset ? "Sektör varsayılana döndürüldü." : "Sektör kaydedildi.", "ok");
      await load();
      open({ ...s, business_count: edit.business_count });
    } catch (e) {
      notify((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!edit) return;
    const extra = edit.business_count ? ` Bu sektördeki ${edit.business_count} işletme "Genel (diğer)" sektörüne geçer.` : "";
    if (!(await ask(`"${edit.name}" sektörü silinsin mi?${extra}`, { danger: true, okLabel: "Sil" }))) return;
    try {
      await api(`/api/sectors/${edit.id}`, { method: "DELETE" });
      notify("Sektör silindi.", "ok");
      setEdit(null);
      load();
    } catch (e) {
      notify((e as Error).message, "err");
    }
  }

  return (
    <div className="card stack">
      <div className="row between">
        <h2 style={{ margin: 0 }}>Sektörler</h2>
        <button className="btn small" onClick={add}>+ Yeni sektör</button>
      </div>
      <div className="muted small">
        Her işletme bir sektör şablonu seçer. Şablon; yeni işletmede Manken ve Kalıp bölümlerinin açık gelip gelmeyeceğini, ürünlere seçilecek kategorileri ve
        yapay zekâya gidecek ek talimatları belirler. Bölümler her işletmenin kendi sayfasından ayrıca açılıp kapatılabilir.
      </div>
      <div className="sectorlist">
        {list.map((s) => (
          <button key={s.id} type="button" className={`sectoritem ${edit?.id === s.id ? "on" : ""}`} onClick={() => open(s)}>
            <strong>{s.name}</strong>
            <span className="muted small">
              {[s.use_mannequin ? "Manken" : "", s.use_patterns && s.use_mannequin ? "Kalıp" : "", s.categories.length ? `${s.categories.length} kategori` : "", `${s.business_count} işletme`]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </button>
        ))}
      </div>
      {edit && (
        <div className="stack" style={{ borderTop: "1px solid #e5e7eb", paddingTop: 14 }}>
          <div className="grid2">
            <label className="field">
              <span>Sektör adı</span>
              <input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            </label>
            <div className="field">
              <span>Yeni işletmede açık gelecek bölümler</span>
              <label className="check">
                <input type="checkbox" checked={!!edit.use_mannequin} onChange={(e) => setEdit({ ...edit, use_mannequin: e.target.checked ? 1 : 0 })} />
                <span>Manken</span>
              </label>
              <label className="check">
                <input type="checkbox" checked={!!edit.use_patterns} disabled={!edit.use_mannequin} onChange={(e) => setEdit({ ...edit, use_patterns: e.target.checked ? 1 : 0 })} />
                <span>Kalıp</span>
              </label>
            </div>
          </div>
          <label className="field">
            <span>Ürün kategorileri (her satıra bir tane)</span>
            <textarea rows={5} value={edit.categories} onChange={(e) => setEdit({ ...edit, categories: e.target.value })} placeholder={"Peluş oyuncak\nEğitici oyuncak"} />
            <span className="muted small" style={{ fontWeight: 400, marginTop: 4 }}>Manken bölümü kapalı işletmelerde ürünlere bu kategoriler seçilir; yapay zekâ ürünün ne olduğunu buradan anlar.</span>
          </label>
          <label className="field">
            <span>Metin ve konsept talimatı (Türkçe)</span>
            <textarea rows={4} value={edit.guide_tr} onChange={(e) => setEdit({ ...edit, guide_tr: e.target.value })} placeholder="Bu sektörde içerik nasıl olmalı? Neler vurgulansın, nelerden kaçınılsın?" />
            <span className="muted small" style={{ fontWeight: 400, marginTop: 4 }}>Planı yazan metin modeline gider (başlık, açıklama, sahne fikri).</span>
          </label>
          <label className="field">
            <span>Görsel talimatı (İngilizce, isteğe bağlı)</span>
            <textarea rows={4} value={edit.guide_en} onChange={(e) => setEdit({ ...edit, guide_en: e.target.value })} placeholder="Lighting, setting, props, what must never change…" />
            <span className="muted small" style={{ fontWeight: 400, marginTop: 4 }}>Görsel modeline her üretimde aynen eklenir. Görsel modelleri İngilizceyi daha iyi anlar.</span>
          </label>
          <div className="row">
            <button className="btn primary" onClick={() => save()} disabled={busy}>Kaydet</button>
            {edit.builtin ? (
              <button className="btn" onClick={() => save(true)} disabled={busy}>Varsayılana döndür</button>
            ) : (
              <button className="btn danger" onClick={remove} disabled={busy}>Sil</button>
            )}
            <button className="btn" onClick={() => setEdit(null)}>Kapat</button>
          </div>
        </div>
      )}
    </div>
  );
}
