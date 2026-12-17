import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { verifyPassword } from "@/lib/crypto";
import { createSession, isSecureRequest, SESSION_COOKIE } from "@/lib/auth";
import { HttpError, route } from "@/lib/http";

const attempts = new Map<string, { n: number; until: number }>();

export const POST = route(async (req) => {
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0] || "local";
  const a = attempts.get(ip);
  if (a && a.until > Date.now()) throw new HttpError(429, "Çok fazla hatalı deneme. Birkaç dakika sonra tekrar deneyin.");
  const { username, password } = await req.json();
  const row = getDb().prepare("SELECT id, password_hash FROM users WHERE username = ?").get(String(username ?? "").trim()) as
    | { id: number; password_hash: string }
    | undefined;
  if (!row || !verifyPassword(String(password ?? ""), row.password_hash)) {
    const n = (a?.n ?? 0) + 1;
    attempts.set(ip, { n, until: n >= 5 ? Date.now() + 5 * 60_000 : 0 });
    throw new HttpError(401, "Kullanıcı adı veya şifre hatalı.");
  }
  attempts.delete(ip);
  const s = createSession(row.id);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, s.token, { httpOnly: true, sameSite: "lax", secure: isSecureRequest(req), maxAge: s.maxAge, path: "/" });
  return res;
}, { auth: false });
