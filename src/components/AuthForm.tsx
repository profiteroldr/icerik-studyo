"use client";
import { useState } from "react";
import { api } from "./api";

export default function AuthForm({ mode }: { mode: "setup" | "login" }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (mode === "setup" && password !== password2) return setErr("Şifreler eşleşmiyor.");
    setBusy(true);
    try {
      await api(mode === "setup" ? "/api/auth/setup" : "/api/auth/login", { body: { username, password } });
      window.location.href = mode === "setup" ? "/ayarlar" : "/";
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <form className="card stack" onSubmit={submit}>
        <div>
          <h1>İçerik Üretim</h1>
          <div className="muted">{mode === "setup" ? "İlk kurulum: yönetici hesabını oluşturun." : "Giriş yapın"}</div>
        </div>
        <label className="field">
          <span>Kullanıcı adı</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus />
        </label>
        <label className="field">
          <span>Şifre</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "setup" ? "new-password" : "current-password"} />
        </label>
        {mode === "setup" && (
          <label className="field">
            <span>Şifre (tekrar)</span>
            <input type="password" value={password2} onChange={(e) => setPassword2(e.target.value)} autoComplete="new-password" />
          </label>
        )}
        {err && <div className="msg err">{err}</div>}
        <button className="btn primary big" disabled={busy}>
          {mode === "setup" ? "Hesabı oluştur" : "Giriş yap"}
        </button>
      </form>
    </div>
  );
}
