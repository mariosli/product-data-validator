import { chromium } from "playwright";
import { USER_AGENT, pageText } from "./helpers.js";

const url = process.argv[2];
if (!url) throw new Error("Usage: npx tsx src/textOne.ts <url>");

const browser = await chromium.launch();
const page = await browser.newPage({ userAgent: USER_AGENT });
await page.goto(url, { waitUntil: "domcontentloaded" });
const text = await pageText(page);
await browser.close();

// show every tooltip we added, with a bit of text before it
for (const m of text.matchAll(/\[info: [^\]]*\]/g)) {
  console.log(`...${text.slice(Math.max(0, m.index - 60), m.index + m[0].length)}`);
}
console.log(`${text.length} characters`);