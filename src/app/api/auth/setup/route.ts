import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hashPassword } from "@/lib/crypto";
import { createSession, isSecureRequest, SESSION_COOKIE, userCount } from "@/lib/auth";
import { HttpError, route } from "@/lib/http";

export const POST = route(async (req) => {
  if (userCount() > 0) throw new HttpError(403, "Kurulum zaten tamamlanmış.");
  const { username, password } = await req.json();
  const u = String(username ?? "").trim();
  const p = String(password ?? "");
  if (u.length < 3) throw new HttpError(400, "Kullanıcı adı en az 3 karakter olmalı.");
  if (p.length < 8) throw new HttpError(400, "Şifre en az 8 karakter olmalı.");
  const info = getDb().prepare("INSERT INTO users (username, password_hash) VALUES (?, ?)").run(u, hashPassword(p));
  const s = createSession(Number(info.lastInsertRowid));
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, s.token, { httpOnly: true, sameSite: "lax", secure: isSecureRequest(req), maxAge: s.maxAge, path: "/" });
  return res;
}, { auth: false });
