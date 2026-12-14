import { readFile } from "node:fs/promises";
import { PageSnapshot } from "./schema.js";
import { jsonLdPrice } from "./rules.js";
import { loadCatalog } from "./catalog.js";

// Debug tool: every euro amount on a page, with a bit of text around it
const [day, file] = process.argv.slice(2);
if (!day || !file) throw new Error("Usage: npx tsx src/pricesOnPage.ts <yyyy-mm-dd> <file>");

const snap = PageSnapshot.parse(JSON.parse(await readFile(`data/snapshots/${day}/${file}`, "utf8")));
const catalog = await loadCatalog(day);
console.log(`catalog ${catalog[file]}, JSON-LD ${jsonLdPrice(snap)}\n`);

// a number followed or preceded by € or EUR
for (const m of snap.text.matchAll(/(€\s*\d[\d.,\s]*|\d[\d.,\s]*\s*(€|EUR|eur))/g)) {
  console.log(`...${snap.text.slice(Math.max(0, m.index - 50), m.index + m[0].length + 10)}...`);
}