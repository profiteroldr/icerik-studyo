import { getDb } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { HttpError, json, requireUser, route } from "@/lib/http";

export const POST = route(async (req) => {
  const user = await requireUser();
  const { current, next, username } = await req.json();
  const row = getDb().prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash: string };
  if (!verifyPassword(String(current ?? ""), row.password_hash)) throw new HttpError(400, "Mevcut şifre hatalı.");
  const u = String(username ?? user.username).trim();
  if (u.length < 3) throw new HttpError(400, "Kullanıcı adı en az 3 karakter olmalı.");
  const n = String(next ?? "");
  if (n && n.length < 8) throw new HttpError(400, "Yeni şifre en az 8 karakter olmalı.");
  getDb()
    .prepare("UPDATE users SET username = ?, password_hash = ? WHERE id = ?")
    .run(u, n ? hashPassword(n) : row.password_hash, user.id);
  return json({ ok: true });
});
