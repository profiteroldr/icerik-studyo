"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, fileUrl } from "./api";
import type { Mannequin } from "./types";
import MannequinCreateModal from "./MannequinCreateModal";

export default function MannequinList() {
  const router = useRouter();
  const [list, setList] = useState<Mannequin[] | null>(null);
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [creating, setCreating] = useState(false);
  const load = () => api<Mannequin[]>("/api/mannequins").then(setList).catch((e) => setErr(e.message));
  useEffect(() => {
    load();
  }, []);
  const busy = !!list?.some((m) => m.status === "creating");
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [busy]);
  async function create() {
    try {
      const r = await api<{ id: number }>("/api/mannequins", { body: { name } });
      router.push(`/mankenler/${r.id}`);
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  return (
    <div style={{ maxWidth: 1100 }}>
      <div className="row between" style={{ marginBottom: 16 }}>
        <h1 style={{ margin: 0 }}>Mankenler</h1>
        <div className="row" style={{ gap: 6 }}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Yeni manken adı (örn: Kaan)" style={{ width: 240 }} onKeyDown={(e) => e.key === "Enter" && name.trim() && create()} />
          <button className="btn" onClick={create} disabled={!name.trim()}>Boş oluştur (görsel yükleyeceğim)</button>
          <button className="btn primary" onClick={() => setCreating(true)}>✦ Manken yarat</button>
        </div>
      </div>
      <div className="muted small" style={{ marginBottom: 16 }}>Mankenler tüm işletmelerde ortaktır. Her mankene tam boy, çok açılı vücut, yüz açıları ve ifadeler görsellerini yükle; üretimde seçip poz ve kadraj belirleyebilirsin.</div>
      {err && <div className="msg err">{err}</div>}
      {list && list.length === 0 && <div className="card muted">Henüz manken yok.</div>}
      <div className="mcards">
        {list?.map((m) => (
          <Link key={m.id} href={`/mankenler/${m.id}`} className="mcard">
            <div className="mcover">{m.cover ? <img src={fileUrl(m.cover)} alt="" /> : <span>{m.name.slice(0, 1)}</span>}</div>
            <div className="mmeta">
              <strong>{m.name}</strong>
              <div className="muted small">{m.image_count ?? 0} görsel · {m.job_count ?? 0} içerik</div>
              {m.status === "creating" ? (
                <div className="small" style={{ color: "var(--accent)" }}>Oluşturuluyor… {m.step}</div>
              ) : m.status === "failed" ? (
                <div className="small" style={{ color: "#b3261e" }}>Oluşturma yarım kaldı</div>
              ) : (
                !m.description && <div className="small" style={{ color: "#7a5300" }}>Görünüm tanımı yok</div>
              )}
            </div>
          </Link>
        ))}
      </div>
      {creating && <MannequinCreateModal onClose={() => setCreating(false)} />}
    </div>
  );
}
