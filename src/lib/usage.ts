import { getDb } from "./db";

export type UsageTag = { business_id: number | null; job_id?: number | null; kind: string };
export type Usage = { tokensIn: number; tokensOut: number };

/** Record one AI call. Never throws – statistics must not break generation. */
export function logUsage(tag: UsageTag | undefined, call: { provider: string; model: string; usage: Usage; cost: number }) {
  if (!tag) return;
  try {
    getDb()
      .prepare("INSERT INTO usage_log (business_id, job_id, kind, provider, model, tokens_in, tokens_out, cost) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run(tag.business_id, tag.job_id ?? null, tag.kind, call.provider, call.model, Math.round(call.usage.tokensIn), Math.round(call.usage.tokensOut), call.cost || 0);
  } catch (e) {
    console.error("usage log", e);
  }
}

export function oaUsage(j: { usage?: { prompt_tokens?: number; completion_tokens?: number } }): Usage {
  return { tokensIn: Number(j.usage?.prompt_tokens ?? 0) || 0, tokensOut: Number(j.usage?.completion_tokens ?? 0) || 0 };
}

export function googleUsage(j: { usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number } }): Usage {
  const m = j.usageMetadata ?? {};
  return { tokensIn: Number(m.promptTokenCount ?? 0) || 0, tokensOut: (Number(m.candidatesTokenCount ?? 0) || 0) + (Number(m.thoughtsTokenCount ?? 0) || 0) };
}
