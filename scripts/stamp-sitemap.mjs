#!/usr/bin/env node
// The build date is the sitemap's lastmod (W3C date, UTC): every deploy ships the pages as built that day.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const file = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "sitemap.xml");
const today = new Date().toISOString().slice(0, 10);
writeFileSync(file, readFileSync(file, "utf8").replace(/<lastmod>[^<]*<\/lastmod>/g, `<lastmod>${today}</lastmod>`));
console.log(`[sitemap] lastmod ${today}`);
