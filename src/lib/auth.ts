import { cookies } from "next/headers";
import { getDb } from "./db";
import { randomToken } from "./crypto";

export const SESSION_COOKIE = "iu_session";
const SESSION_DAYS = 30;

export type User = { id: number; username: string };

export function userCount(): number {
  return (getDb().prepare("SELECT COUNT(*) c FROM users").get() as { c: number }).c;
}

export function createSession(userId: number): { token: string; maxAge: number } {
  const token = randomToken();
  const maxAge = SESSION_DAYS * 24 * 3600;
  getDb()
    .prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)")
    .run(token, userId, Date.now() + maxAge * 1000);
  getDb().prepare("DELETE FROM sessions WHERE expires_at < ?").run(Date.now());
  return { token, maxAge };
}

export function deleteSession(token: string) {
  getDb().prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

export function userFromToken(token: string | undefined): User | null {
  if (!token) return null;
  const row = getDb()
    .prepare(
      "SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?"
    )
    .get(token, Date.now()) as User | undefined;
  return row ?? null;
}

export async function currentUser(): Promise<User | null> {
  const store = await cookies();
  return userFromToken(store.get(SESSION_COOKIE)?.value);
}

export function isSecureRequest(req: Request): boolean {
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return new URL(req.url).protocol === "https:";
}
