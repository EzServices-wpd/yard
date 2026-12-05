import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, test } from "node:test";
import { getRequest } from "@tanstack/react-start/server";
import { xaiFetch } from "../src/lib/ai/xai.server.ts";

// A bot, a headless browser or a client with no UA gets no paid xAI call; a real browser is unchanged.
const BOTS = [
  "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.1; +https://openai.com/gptbot",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)",
  "CCBot/2.0 (https://commoncrawl.org/faq/)",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)",
  "Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)",
  "Mozilla/5.0 (compatible; DuckDuckBot-Https/1.1; https://duckduckgo.com/duckduckbot)",
  "Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)",
  "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0.0.0 Safari/537.36",
  "curl/8.4.0",
  "python-requests/2.31.0",
];
const EMPTY = ["", "   "];
const BROWSERS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0",
  "Mozilla/5.0 (Linux; Android 10; CUBOT_X19) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0",
];

const eventStorage = () => (globalThis as any)[Symbol.for("tanstack-start:event-storage")] as { run<T>(s: unknown, f: () => T): T };
void getRequest; // importing it creates the Start event storage the server functions read
const asRequest = <T>(ua: string | null, f: () => Promise<T>) => {
  const headers = new Headers({ "x-real-ip": `test-${Math.random()}` });
  if (ua !== null) headers.set("user-agent", ua);
  return eventStorage().run({ h3Event: { req: new Request("https://yard.wiki/workspace?q=bookcase", { method: "POST", headers }) } }, f);
};

const realFetch = globalThis.fetch;
let calls: string[];
beforeEach(() => {
  process.env.XAI_API_KEY = "test-key-not-real";
  calls = [];
  globalThis.fetch = (async (url: string) => { calls.push(String(url)); return new Response("{}"); }) as typeof fetch;
});
afterEach(() => { globalThis.fetch = realFetch; delete process.env.XAI_API_KEY; });

const ask = (ua: string | null) => asRequest(ua, () => xaiFetch("chat/completions", { messages: [] }));

test("a known bot or headless UA makes 0 xAI calls and gets the same refusal as a missing key", async () => {
  for (const ua of BOTS) {
    const r = await ask(ua);
    assert.deepEqual(r, { ok: false, error: "AI is not available in this environment" }, ua);
  }
  assert.equal(calls.length, 0);
});

test("a request with no User-Agent (or a blank one) makes 0 xAI calls", async () => {
  for (const ua of [null, ...EMPTY]) assert.equal((await ask(ua)).ok, false, JSON.stringify(ua));
  assert.equal(calls.length, 0);
});

test("the image door is guarded too", async () => {
  const r = await asRequest(BOTS[0], () => xaiFetch("images/generations", { prompt: "x" }));
  assert.equal(r.ok, false);
  assert.equal(calls.length, 0);
});

test("a normal browser UA is unchanged: the call is attempted", async () => {
  for (const ua of BROWSERS) {
    const r = await ask(ua);
    assert.equal(r.ok, true, ua);
  }
  assert.equal(calls.length, BROWSERS.length);
  assert.ok(calls.every((u) => u === "https://api.x.ai/v1/chat/completions"));
});

test("outside a web request (scripts, tests) nothing changes", async () => {
  assert.equal((await xaiFetch("chat/completions", { messages: [] })).ok, true);
  assert.equal(calls.length, 1);
});

test("robots.txt leaves /workspace and /api/og crawlable: a shared build's link preview (X, LinkedIn, Facebook) reads its og tags", () => {
  const lines = readFileSync(new URL("../public/robots.txt", import.meta.url), "utf8").split("\n").map((l) => l.trim());
  assert.ok(!lines.some((l) => /^Disallow:\s*\/(workspace|api|plans|)\s*$/.test(l)), "never disallow /, /plans, /workspace or /api");
  assert.ok(lines.includes("Sitemap: https://yard.wiki/sitemap.xml"));
});
