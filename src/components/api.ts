"use client";

export async function api<T = unknown>(
  url: string,
  opts: { method?: string; body?: unknown; form?: FormData } = {}
): Promise<T> {
  const init: RequestInit = { method: opts.method ?? (opts.body || opts.form ? "POST" : "GET") };
  if (opts.form) init.body = opts.form;
  else if (opts.body !== undefined) {
    init.body = JSON.stringify(opts.body);
    init.headers = { "Content-Type": "application/json" };
  }
  const res = await fetch(url, init);
  if (res.status === 401 && !url.startsWith("/api/auth")) {
    window.location.href = "/giris";
    throw new Error("Oturum süresi doldu.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `İstek başarısız (${res.status}).`);
  return data as T;
}

export function fileUrl(rel: string | null | undefined, download?: string) {
  if (!rel) return "";
  return `/api/files/${rel}` + (download ? `?download=1&name=${encodeURIComponent(download)}` : "");
}

export function storageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function storageSet(key: string, v: string) {
  try {
    window.localStorage.setItem(key, v);
  } catch {}
}

export function money(n: number) {
  return "$" + (n || 0).toFixed(n && n < 0.1 ? 4 : 2);
}

/** SQLite stores UTC ("YYYY-MM-DD HH:MM:SS"); show it in the browser's local time. */
export function fmtDate(s: string | null | undefined) {
  if (!s) return "";
  const d = new Date(s.replace(" ", "T") + "Z");
  if (isNaN(d.getTime())) return s;
  return d.toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
