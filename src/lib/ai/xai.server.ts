import { getRequest } from "@tanstack/react-start/server";
import { isBotUa } from "./botUa";
import { underDailyCap, type CapBucket } from "./dailyCap.server";

export const CAP_MESSAGE = "That's today's free AI lookups for this visitor. Built-in shapes and saved recipes still work; lookups reset tomorrow.";

/** Whether the key is set (never the key itself), for callers that must stay off without it. */
export const hasXaiKey = () => !!process.env.XAI_API_KEY;

/** What a request read as a bot, headless browser or no-UA client gets instead of an AI call. Shown by the plan drawer's "Add more instructions" and "Render" errors; keeps "not available" so a lookup falls back like a missing key (recipeBuild timedLookup). */
export const BOT_MESSAGE = "AI extras are not available in this browser. Yard's own model, plan and steps still work.";

/** True when the current web request comes from a bot, headless browser or client with no User-Agent. Outside a request (scripts, tests) it is false. */
export function crawlerRequest(): boolean {
  let req: Request | undefined;
  try { req = getRequest(); } catch { return false; }
  return !!req && isBotUa(req.headers.get("user-agent"));
}

/** The only door to api.x.ai: a bot/headless/no-UA request or no key → unavailable; over the visitor's daily cap → refused before any spend. */
export async function xaiFetch(path: "chat/completions" | "images/generations", body: unknown, bucket: CapBucket = path === "images/generations" ? "image" : "ai", init: { signal?: AbortSignal } = {}): Promise<{ ok: true; res: Response } | { ok: false; error: string; capped?: boolean }> {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) return { ok: false, error: "AI is not available in this environment" };
  if (crawlerRequest()) return { ok: false, error: BOT_MESSAGE };
  if (!(await underDailyCap(bucket))) return { ok: false, error: CAP_MESSAGE, capped: true };
  const res = await fetch(`https://api.x.ai/v1/${path}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` }, body: JSON.stringify(body), signal: init.signal });
  return { ok: true, res };
}
