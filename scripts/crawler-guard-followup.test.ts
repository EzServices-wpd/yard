import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { getRequest } from "@tanstack/react-start/server";
import * as xai from "../src/lib/ai/xai.server.ts";
import { isBotUa } from "../src/lib/ai/botUa.ts";
import { serverDeps } from "../src/lib/ai/readPrompt.server.ts";
import { readPrompt } from "../src/lib/yard/aiReader/core.ts";
import { timedLookup, UNAVAILABLE } from "../src/lib/yard/recipeBuild.ts";

// #551 follow-up (Critic 2): bot tokens only, never a real app; a bot makes no store call on the reader; a misflagged visitor reads a plain, true line.
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
const BOT = "Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)";

test("Yandex: its crawlers are bots, its browser and search app are people", () => {
  for (const ua of [
    BOT,
    "Mozilla/5.0 (compatible; YandexImages/3.0; +http://yandex.com/bots)",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 8_1 like Mac OS X) AppleWebKit/600.1.4 (KHTML, like Gecko) Version/8.0 Mobile/12B411 Safari/600.1.4 (compatible; YandexMobileBot/3.0; +http://yandex.com/bots)",
    "Mozilla/5.0 (compatible; YandexAccessibilityBot/3.0; +http://yandex.com/bots)",
    "Mozilla/5.0 (compatible; YandexRenderResourcesBot/1.0; +http://yandex.com/bots)",
  ]) assert.equal(isBotUa(ua), true, ua);
  // Every robot on Yandex's own list (yandex.com/support/webmaster/en/robot-workings/check-yandex-robots) signs "+http://yandex.com/bots",
  // including the ones whose token has no "bot" (Direct, RCA previews, Pagechecker, Userproxy, Metrika…): all stay bots, as on release.
  for (const t of ["YandexAdNet/1.0", "YandexBlogs/0.99; robot", "YandexCalendar/1.0", "YandexDirect/3.0", "YandexDirectDyn/1.0", "YandexFeed/1.0",
    "YaDirectFetcher/1.0; Dyatel", "YandexImageResizer/2.0", "YandexMarket/2.0", "YandexMedia/3.0", "YandexOntoDB/1.0", "YandexOntoDBAPI/1.0",
    "YandexPagechecker/1.0", "YandexPartner/3.0", "YandexRCA/1.0", "YandexSearchShop/1.0", "YandexSitelinks; Dyatel", "YandexTracker/1.0",
    "YandexUserproxy; robot", "YandexVertis/3.0", "YandexVerticals/1.0", "YandexAdditional/1.0"])
    assert.equal(isBotUa(`Mozilla/5.0 (compatible; ${t}; +http://yandex.com/bots)`), true, t);
  for (const ua of [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 YaBrowser/24.4.0.0 Safari/537.36",
    "Mozilla/5.0 (Linux; Android 13; SM-A536B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.230 YaApp_Android/24.10.1 YaSearchBrowser/24.10.1 BroPP/1.0 SA/3 Mobile Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 YandexSearch/23.95",
  ]) assert.equal(isBotUa(ua), false, ua);
});

test("the other bare names match only their fetchers, not an app's in-app browser", () => {
  for (const ua of ["WhatsApp/2.23.20.0 A", "anthropic-ai", "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)", "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)"])
    assert.equal(isBotUa(ua), true, ua);
  // In-app browser shapes (the host app's token after a real browser UA).
  for (const ua of [
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/2.24.1.76",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Perplexity/2.40.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Claude/0.9.3 Chrome/128.0.6613.36 Electron/32.0.1 Safari/537.36 Anthropic",
  ]) assert.equal(isBotUa(ua), false, ua);
});

const eventStorage = () => (globalThis as any)[Symbol.for("tanstack-start:event-storage")] as { run<T>(s: unknown, f: () => T): T };
void getRequest; // creates the Start event storage the server functions read
const asRequest = <T>(ua: string, f: () => Promise<T>) =>
  eventStorage().run({ h3Event: { req: new Request("https://yard.wiki/workspace", { method: "POST", headers: { "user-agent": ua, "x-real-ip": `t-${Math.random()}` } }) } }, f);

const realFetch = globalThis.fetch;
let calls: string[];
beforeEach(() => {
  Object.assign(process.env, { XAI_API_KEY: "test-key-not-real", YARD_AI_READER: "on", UPSTASH_REDIS_REST_URL: "https://store.invalid", UPSTASH_REDIS_REST_TOKEN: "t" });
  calls = [];
  globalThis.fetch = (async (url: string) => {
    calls.push(String(url));
    return String(url).startsWith("https://store.invalid") ? Response.json([{ result: "0.001" }, { result: 1 }]) : Response.json({ choices: [{ message: { content: "{}" } }] });
  }) as typeof fetch;
});
afterEach(() => { globalThis.fetch = realFetch; for (const k of ["XAI_API_KEY", "YARD_AI_READER", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"]) delete process.env[k]; });

const Q = "linen closet 30x18x72";
test("a bot reaching the prompt reader makes 0 store calls and 0 xAI calls; a browser still reserves and calls", async () => {
  await asRequest(BOT, () => readPrompt(Q, false, serverDeps()));
  assert.deepEqual(calls, [], "bot: no Upstash reserve/refund, no xAI");
  await asRequest(CHROME, () => readPrompt(Q, false, serverDeps()));
  assert.ok(calls.some((u) => u.startsWith("https://store.invalid")), "browser: the $ counter is reserved");
  assert.ok(calls.includes("https://api.x.ai/v1/chat/completions"), "browser: the model is called");
});

test("a misflagged visitor reads a plain, true line; the bench still treats it as 'no lookup' (TRY_SAMPLE path)", async () => {
  const r = await asRequest(BOT, () => xai.xaiFetch("chat/completions", {}));
  assert.deepEqual(r, { ok: false, error: xai.BOT_MESSAGE });
  assert.notEqual(xai.BOT_MESSAGE, "AI is not available in this environment");
  await assert.rejects(timedLookup(async () => ({ ok: false, error: xai.BOT_MESSAGE }))("x"), new RegExp(`^Error: ${UNAVAILABLE}$`));
  delete process.env.XAI_API_KEY;
  assert.deepEqual(await xai.xaiFetch("chat/completions", {}), { ok: false, error: "AI is not available in this environment" }, "no key: unchanged");
  assert.equal(calls.length, 0);
});
