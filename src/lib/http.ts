import { NextResponse } from "next/server";
import { currentUser, User } from "./auth";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export async function requireUser(): Promise<User> {
  const u = await currentUser();
  if (!u) throw new HttpError(401, "Oturum açmanız gerekiyor.");
  return u;
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** Wraps a route handler: requires a session and turns errors into JSON. */
export function route<C>(handler: Handler<C>, opts: { auth?: boolean } = {}): Handler<C> {
  return async (req, ctx) => {
    try {
      if (opts.auth !== false) await requireUser();
      return await handler(req, ctx);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: (e as Error).message || "Beklenmeyen bir hata oluştu." }, 500);
    }
  };
}

export function intParam(v: string | undefined | null): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, "Geçersiz kimlik.");
  return n;
}
