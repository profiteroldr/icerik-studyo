import { decrypt, maskKey } from "./crypto";

export type ProviderRow = { id: number; name: string; type: string; base_url: string; api_key_enc: string; created_at: string; last_text_model: string; last_image_model: string };

export function publicProvider(r: ProviderRow) {
  let masked = "";
  try {
    masked = maskKey(decrypt(r.api_key_enc));
  } catch {
    masked = "(çözülemedi – anahtarı yeniden girin)";
  }
  return { id: r.id, name: r.name, type: r.type, base_url: r.base_url, key_masked: masked, created_at: r.created_at, last_text_model: r.last_text_model, last_image_model: r.last_image_model };
}

