"use client";
import { useEffect, useMemo, useState } from "react";
import { api } from "./api";
import type { Business } from "./types";

type BizRow = {
  id: number | null;
  name: string;
  contents: number;
  derived: number;
  calls: number;
  tokens_in: number;
  tokens_out: number;
  tokens: number;
  cost: number;
  cost_per_content: number | null;
  tracked: number;
  tokens_per_content: number | null;
};
type Data = {
  period: { from: string; to: string };
  totals: Omit<BizRow, "id" | "name">;
  businesses: BizRow[];
  byKind: { kind: string; calls: number; tokens: number; cost: number }[];
  byModel: { model: string; provider: string; calls: number; tokens: number; cost: number }[];
  daily: { day: string; cost: number; tokens: number }[];
  notes: { legacy: number; zeroCost: number };
};

const KIND_LABEL: Record<string, string> = {
  plan: "Plan (metin)",
  series: "Seri planı",
  image: "Görsel üretimi",
  revise: "Görsel revizyonu",
  qc: "Kalite kontrolü",
  caption: "Açıklama yenileme",
  analysis: "Görsel analizi",
  style: "Stil özeti",
  mannequin: "Manken analizi",
  type_guide: "Tür rehberi analizi",
  variants: "Başlık varyantları",
  pattern: "Kalıp analizi",
  format: "Format analizi",
  mannequin_create: "Manken yaratma",
  eski: "v7 öncesi kayıt",
};

const PERIODS = [
  { id: "month", label: "Bu ay" },
  { id: "lastmonth", label: "Geçen ay" },
  { id: "30", label: "Son 30 gün" },
  { id: "year", label: "Bu yıl" },
  { id: "all", label: "Tümü" },
  { id: "custom", label: "Özel" },
] as const;

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function range(id: string, cFrom: string, cTo: string): { from: string; to: string } {
  const now = new Date();
  if (id === "month") return { from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to: ymd(now) };
  if (id === "lastmonth") return { from: ymd(new Date(now.getFullYear(), now.getMonth() - 1, 1)), to: ymd(new Date(now.getFullYear(), now.getMonth(), 0)) };
  if (id === "30") return { from: ymd(new Date(now.getTime() - 29 * 864e5)), to: ymd(now) };
  if (id === "year") return { from: ymd(new Date(now.getFullYear(), 0, 1)), to: ymd(now) };
  if (id === "custom") return { from: cFrom, to: cTo };
  return { from: "", to: "" };
}

const nf = new Intl.NumberFormat("tr-TR");
const tok = (n: number | null) => (n === null ? "—" : nf.format(Math.round(n)));
const usd = (n: number | null, d = 4) => (n === null ? "—" : "$" + n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: d }));

export default function DataView() {
  const [period, setPeriod] = useState("month");
  const [cFrom, setCFrom] = useState(ymd(new Date(Date.now() - 6 * 864e5)));
  const [cTo, setCTo] = useState(ymd(new Date()));
  const [bid, setBid] = useState("");
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api<Business[]>("/api/businesses").then(setBusinesses).catch(() => {});
  }, []);

  const r = useMemo(() => range(period, cFrom, cTo), [period, cFrom, cTo]);

  useEffect(() => {
    const q = new URLSearchParams({ tz: String(-new Date().getTimezoneOffset()) });
    if (r.from) q.set("from", r.from);
    if (r.to) q.set("to", r.to);
    if (bid) q.set("business_id", bid);
    setErr("");
    api<Data>(`/api/usage?${q}`).then(setData).catch((e) => setErr(e.message));
  }, [r, bid]);

  function csv() {
    if (!data) return;
    const head = ["İşletme", "İçerik", "Ücretsiz türetilen", "Çağrı", "Giriş token", "Çıkış token", "Toplam token", "Maliyet ($)", "İçerik başına $", "İçerik başına token"];
    const rows = [...data.businesses, { ...data.totals, id: -1, name: "TOPLAM" } as BizRow].map((b) => [
      b.name,
      b.contents,
      b.derived,
      b.calls,
      b.tokens_in,
      b.tokens_out,
      b.tokens,
      b.cost.toFixed(4).replace(".", ","),
      b.cost_per_content === null ? "" : b.cost_per_content.toFixed(4).replace(".", ","),
      b.tokens_per_content === null ? "" : Math.round(b.tokens_per_content),
    ]);
    const cell = (v: string | number) => (/[";\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
    const text = "\ufeff" + [head, ...rows].map((x) => x.map(cell).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    a.download = `veriler-${r.from || "baslangic"}-${r.to || "bugun"}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const t = data?.totals;
  const maxDay = Math.max(0.000001, ...(data?.daily ?? []).map((d) => d.cost));

  return (
    <div style={{ maxWidth: 1200 }}>
      <div className="row between" style={{ marginBottom: 16 }}>
        <h1 style={{ margin: 0 }}>Veriler</h1>
        <button className="btn small" onClick={csv} disabled={!data}>CSV indir</button>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="row" style={{ gap: 12 }}>
          <div className="seg">
            {PERIODS.map((p) => (
              <button key={p.id} className={period === p.id ? "on" : ""} onClick={() => setPeriod(p.id)}>{p.label}</button>
            ))}
          </div>
          {period === "custom" && (
            <div className="row" style={{ gap: 6 }}>
              <input type="date" value={cFrom} onChange={(e) => setCFrom(e.target.value)} style={{ width: 160 }} />
              <span className="muted">–</span>
              <input type="date" value={cTo} onChange={(e) => setCTo(e.target.value)} style={{ width: 160 }} />
            </div>
          )}
          <select value={bid} onChange={(e) => setBid(e.target.value)} style={{ maxWidth: 260, marginLeft: "auto" }}>
            <option value="">Tüm işletmeler</option>
            {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
      </div>

      {err && <div className="msg err">{err}</div>}
      {!data && !err && <div className="muted">Yükleniyor…</div>}

      {data && t && (
        <div className="stack">
          {(data.notes.legacy > 0 || data.notes.zeroCost > 0) && (
            <div className="msg info small">
              {data.notes.legacy > 0 && <div>Bu dönemde v7 öncesine ait {data.notes.legacy} kayıt var: bunların yalnızca maliyeti biliniyor, token bilgisi yok.</div>}
              {data.notes.zeroCost > 0 && <div>{data.notes.zeroCost} çağrı $0 görünüyor: bazı sağlayıcılar (ör. Google'a doğrudan bağlantı) maliyet bildirmiyor; tokenlar yine de sayılıyor.</div>}
            </div>
          )}

          <div className="kpis">
            <div className="kpi"><span>Toplam maliyet</span><strong>{usd(t.cost)}</strong></div>
            <div className="kpi">
              <span>Toplam token</span>
              <strong>{tok(t.tokens)}</strong>
              <small>giriş {tok(t.tokens_in)} · çıkış {tok(t.tokens_out)}</small>
            </div>
            <div className="kpi">
              <span>Üretilen içerik</span>
              <strong>{nf.format(t.contents)}</strong>
              <small>+ {nf.format(t.derived)} ücretsiz türetilen</small>
            </div>
            <div className="kpi"><span>İçerik başına maliyet</span><strong>{usd(t.cost_per_content)}</strong></div>
            <div className="kpi">
              <span>İçerik başına token</span>
              <strong>{tok(t.tokens_per_content)}</strong>
              {t.tracked < t.contents && <small>token bilgisi olan {nf.format(t.tracked)} içerik üzerinden</small>}
            </div>
            <div className="kpi"><span>Yapay zekâ çağrısı</span><strong>{nf.format(t.calls)}</strong></div>
          </div>

          {data.daily.length > 1 && (
            <div className="card">
              <h2>Günlük maliyet</h2>
              <div className="bars">
                {data.daily.map((d) => (
                  <div key={d.day} className="bar" title={`${d.day}: ${usd(d.cost)} · ${tok(d.tokens)} token`}>
                    <div style={{ height: `${Math.max(2, (d.cost / maxDay) * 100)}%` }} />
                    <span>{d.day.slice(8, 10)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card">
            <h2>İşletmelere göre</h2>
            <div style={{ overflowX: "auto" }}>
              <table className="dtable">
                <thead>
                  <tr>
                    <th>İşletme</th>
                    <th className="num">İçerik</th>
                    <th className="num">Ücretsiz türetilen</th>
                    <th className="num">Token</th>
                    <th className="num">Maliyet</th>
                    <th className="num">İçerik başına $</th>
                    <th className="num">İçerik başına token</th>
                  </tr>
                </thead>
                <tbody>
                  {data.businesses.length === 0 && (
                    <tr><td colSpan={7} className="muted">Bu dönemde kayıt yok.</td></tr>
                  )}
                  {data.businesses.map((b) => (
                    <tr key={String(b.id)}>
                      <td>{b.name}</td>
                      <td className="num">{nf.format(b.contents)}</td>
                      <td className="num">{nf.format(b.derived)}</td>
                      <td className="num" title={`giriş ${tok(b.tokens_in)} · çıkış ${tok(b.tokens_out)}`}>{tok(b.tokens)}</td>
                      <td className="num">{usd(b.cost)}</td>
                      <td className="num">{usd(b.cost_per_content)}</td>
                      <td className="num" title={b.tracked < b.contents ? `token bilgisi olan ${b.tracked} içerik üzerinden` : ""}>
                        {tok(b.tokens_per_content)}
                        {b.tracked < b.contents && b.tracked > 0 && <span className="muted">*</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
                {data.businesses.length > 1 && (
                  <tfoot>
                    <tr>
                      <td>Toplam</td>
                      <td className="num">{nf.format(t.contents)}</td>
                      <td className="num">{nf.format(t.derived)}</td>
                      <td className="num">{tok(t.tokens)}</td>
                      <td className="num">{usd(t.cost)}</td>
                      <td className="num">{usd(t.cost_per_content)}</td>
                      <td className="num">{tok(t.tokens_per_content)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            <div className="muted small" style={{ marginTop: 8 }}>
              İçerik: tamamlanan yeni içerikler ve görsel revizyonları. * İçerik başına token yalnızca token bilgisi olan (v7 ve sonrası) içerikler üzerinden hesaplanır. Ücretsiz türetilen: metni yeniden basma ve başka boyut (yapay zekâ kullanılmaz). Maliyet ve token; plan, görsel, kalite kontrolü, görsel analizi ve stil özeti dahil tüm çağrıları kapsar.
            </div>
          </div>

          <div className="grid2" style={{ alignItems: "start" }}>
            <div className="card">
              <h2>Çağrı türüne göre</h2>
              <table className="dtable">
                <thead><tr><th>Tür</th><th className="num">Çağrı</th><th className="num">Token</th><th className="num">Maliyet</th></tr></thead>
                <tbody>
                  {data.byKind.map((k) => (
                    <tr key={k.kind}>
                      <td>{KIND_LABEL[k.kind] ?? k.kind}</td>
                      <td className="num">{nf.format(k.calls)}</td>
                      <td className="num">{tok(k.tokens)}</td>
                      <td className="num">{usd(k.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card">
              <h2>Modele göre</h2>
              <table className="dtable">
                <thead><tr><th>Model</th><th className="num">Çağrı</th><th className="num">Token</th><th className="num">Maliyet</th></tr></thead>
                <tbody>
                  {data.byModel.map((m) => (
                    <tr key={m.model + m.provider}>
                      <td>
                        <span className="mono">{m.model}</span>
                        {m.provider && <div className="muted small">{m.provider}</div>}
                      </td>
                      <td className="num">{nf.format(m.calls)}</td>
                      <td className="num">{tok(m.tokens)}</td>
                      <td className="num">{usd(m.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
