/**
 * Who must never cause a paid AI call: search and AI crawlers, link-preview fetchers, headless browsers, plain HTTP
 * clients and anything with no User-Agent. Real browsers (incl. odd phones like "CUBOT_X19") must not match, hence the
 * named list plus "<name>bot/<version>" rather than a bare "bot". A company name is never enough: only its fetchers' tokens
 * (the Yandex search app "YandexSearch/…", an in-app "WhatsApp/…", "Perplexity/…" or an Anthropic app stay people).
 */
const BOT_UA = new RegExp([
  "[a-z]bot/\\d", "googlebot", "bingbot", "gptbot", "claudebot", "perplexitybot", "perplexity-user", "ccbot", "applebot", "yandex\\w*bot", "yandex(?:images|video|favicons|metrika|webmaster)", "yandex\\.com/bots", "duckduckbot", "bytespider",
  "facebookexternalhit", "facebot", "chatgpt-user", "oai-searchbot", "anthropic-ai", "claude-web", "claude-user", "claude-searchbot", "meta-externalagent", "amazonbot", "petalbot", "baiduspider",
  "semrush", "ahrefs", "mj12bot", "slackbot", "twitterbot", "linkedinbot", "^whatsapp/", "telegrambot", "discordbot",
  "headless", "phantomjs", "puppeteer", "playwright", "crawler", "spider", "scraper",
  "^curl/", "^wget/", "python-", "node-fetch", "undici", "axios", "go-http-client", "libwww", "^java/", "httpclient", "httpx", "aiohttp", "scrapy",
].join("|"), "i");

/** True for a bot, headless browser, plain HTTP client or a missing/blank User-Agent. */
export const isBotUa = (ua: string | null | undefined): boolean => !ua?.trim() || BOT_UA.test(ua);
