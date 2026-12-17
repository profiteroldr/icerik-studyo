import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { deleteSession, SESSION_COOKIE } from "@/lib/auth";
import { route } from "@/lib/http";

export const POST = route(async () => {
  const store = await cookies();
  const t = store.get(SESSION_COOKIE)?.value;
  if (t) deleteSession(t);
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}, { auth: false });
