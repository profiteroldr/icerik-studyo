"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api } from "./api";

const LINKS = [
  { href: "/", label: "İçerik Üret" },
  { href: "/arsiv", label: "Arşiv" },
  { href: "/isletmeler", label: "İşletmeler" },
  { href: "/mankenler", label: "Mankenler" },
  { href: "/kaliplar", label: "Kalıplar" },
];
const BOTTOM_LINKS = [
  { href: "/ek-ozellikler", label: "Ek özellikler" },
  { href: "/veriler", label: "Veriler" },
  { href: "/ayarlar", label: "Ayarlar" },
];

export default function Sidebar({ username }: { username: string }) {
  const path = usePathname();
  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    window.location.href = "/giris";
  }
  return (
    <aside className="sidebar">
      <div className="brand">
        İçerik Üretim
        <small>v18 · {username}</small>
      </div>
      <nav className="nav">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={isActive(l.href) ? "active" : ""}>
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="bottom">
        <nav className="nav">
          {BOTTOM_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={isActive(l.href) ? "active" : ""}>
              {l.label}
            </Link>
          ))}
        </nav>
        <button className="logout" onClick={logout}>Çıkış</button>
      </div>
    </aside>
  );
}
