"use client";
import { useEffect, useState } from "react";
import { api, fileUrl, fmtDate } from "./api";
import type { PlanItem } from "./types";
import { contentTypeLabel } from "@/lib/content";

/** Pick a plan from the archive to reuse as-is or as an example. */
export default function PlanPicker({
  businessId,
  selected,
  onSelect,
}: {
  businessId: number;
  selected: PlanItem | null;
  onSelect: (p: PlanItem | null) => void;
}) {
  const [list, setList] = useState<PlanItem[]>([]);
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      const sp = new URLSearchParams();
      if (!all) sp.set("business_id", String(businessId));
      if (q.trim()) sp.set("q", q.trim());
      api<PlanItem[]>(`/api/plans?${sp}`)
        .then(setList)
        .catch(() => setList([]))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [businessId, q, all]);

  return (
    <div>
      <div className="row" style={{ gap: 8 }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Planlarda ara: başlık, açıklama, not…" style={{ flex: 1, minWidth: 200 }} />
        <label className="check">
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
          Tüm işletmeler
        </label>
      </div>
      <div className="plist">
        {loading && list.length === 0 && <div className="muted small" style={{ padding: 10 }}>Yükleniyor…</div>}
        {!loading && list.length === 0 && <div className="muted small" style={{ padding: 10 }}>Kullanılabilir plan yok. Üretilen ya da onay bekleyen içeriklerin planları burada listelenir.</div>}
        {list.map((p) => (
          <button type="button" key={p.id} className={`pitem ${selected?.id === p.id ? "on" : ""}`} onClick={() => onSelect(selected?.id === p.id ? null : p)}>
            <div className="pthumb">{p.output_file ? <img src={fileUrl(p.output_file)} alt="" loading="lazy" /> : <span>Plan</span>}</div>
            <div style={{ minWidth: 0, textAlign: "left" }}>
              <div className="ptitle">
                {p.plan.headline || "(başlıksız)"} {p.rating === 1 && "👍"}
              </div>
              <div className="muted small ptext">{p.plan.subtext || p.caption.slice(0, 90)}</div>
              <div className="muted small">
                #{p.id} · {contentTypeLabel(p.content_type)} · {p.aspect}
                {all && <> · {p.business_name}</>} · {fmtDate(p.created_at)}
                {p.status === "awaiting" && " · onay bekliyor"}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
