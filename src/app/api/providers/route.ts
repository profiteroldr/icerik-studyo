import { getDb } from "@/lib/db";
import { encrypt } from "@/lib/crypto";
import { ProviderRow, publicProvider } from "@/lib/providerView";
import { HttpError, json, route } from "@/lib/http";
import { isOneOf, PROVIDER_TYPES } from "@/lib/content";

export const GET = route(async () => {
  const rows = getDb().prepare("SELECT * FROM providers ORDER BY id").all() as ProviderRow[];
  return json(rows.map(publicProvider));
});

export const POST = route(async (req) => {
  const b = await req.json();
  if (!isOneOf(PROVIDER_TYPES, b.type)) throw new HttpError(400, "Geçersiz sağlayıcı türü.");
  const def = PROVIDER_TYPES.find((p) => p.id === b.type)!;
  const name = String(b.name ?? "").trim() || def.label;
  const baseUrl = String(b.base_url ?? "").trim() || def.baseUrl;
  const key = String(b.api_key ?? "").trim();
  if (!baseUrl) throw new HttpError(400, "Bu sağlayıcı için API adresi (base URL) gerekli.");
  if (!/^https?:\/\//.test(baseUrl)) throw new HttpError(400, "API adresi http(s):// ile başlamalı.");
  if (!key) throw new HttpError(400, "API anahtarı gerekli.");
  const info = getDb()
    .prepare("INSERT INTO providers (name, type, base_url, api_key_enc) VALUES (?, ?, ?, ?)")
    .run(name, b.type, baseUrl.replace(/\/+$/, ""), encrypt(key));
  return json({ id: Number(info.lastInsertRowid) });
});
