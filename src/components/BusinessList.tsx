"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fileUrl } from "./api";
import type { Business } from "./types";

export default function BusinessList() {
  const [list, setList] = useState<Business[] | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    api<Business[]>("/api/businesses").then(setList).catch((e) => setErr(e.message));
  }, []);
  return (
    <div>
      <div className="row between" style={{ marginBottom: 20 }}>
        <h1 style={{ margin: 0 }}>İşletmeler</h1>
        <Link className="btn primary" href="/isletmeler/yeni">Yeni işletme</Link>
      </div>
      {err && <div className="msg err">{err}</div>}
      {list && list.length === 0 && <div className="card muted">Henüz işletme yok.</div>}
      <div className="bcards">
        {list?.map((b) => (
          <Link key={b.id} href={`/isletmeler/${b.id}`} className="bcard">
            <div className="blogo">{b.logo_file ? <img src={fileUrl(b.logo_file)} alt="" /> : b.name.slice(0, 1).toLocaleUpperCase("tr")}</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 650 }}>{b.name}</div>
              <div className="muted small">{[b.sector_name, b.sector].filter(Boolean).join(" · ") || "Sektör girilmemiş"} · {b.job_count ?? 0} içerik</div>
              {b.colors.length > 0 && (
                <div className="row" style={{ gap: 4, marginTop: 4 }}>
                  {b.colors.map((c) => (
                    <span key={c} style={{ width: 14, height: 14, borderRadius: 4, background: c, border: "1px solid #0001" }} />
                  ))}
                </div>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
