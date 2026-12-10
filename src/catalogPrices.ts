import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { SHOPS } from "./shops.js";
import { USER_AGENT, politeDelay, sha256 } from "./helpers.js";

// "149,00 €" -> 149, "1.299,00 €" -> 1299
function parsePrice(text: string): number | null {
  const cleaned = text.replace(/[^\d,]/g, "").replace(",", ".");
  const n = Number(cleaned);
  return cleaned !== "" && Number.isFinite(n) && n > 0 ? n : null;
}

const shop = SHOPS.find((s) => s.id === "instar");
if (!shop) throw new Error("instar not found in SHOPS");
const day = new Date().toISOString().slice(0, 10);
const prices: Record<string, number> = {};

const browser = await chromium.launch();
const page = await browser.newPage({ userAgent: USER_AGENT });

for (const url of shop.categoryPages) {
  const res = await page.goto(url, { waitUntil: "domcontentloaded" });
  if (res?.status() !== 200) throw new Error(`${url} returned ${res?.status()}`);
  await page.waitForSelector(".product-item .standard-price", { timeout: 20_000 });

  const cards = await page.locator(".product-item").evaluateAll((els) =>
    els.map((el) => ({
      href: el.querySelector<HTMLAnchorElement>('a[href*="/product/"]')?.href ?? null,
      priceText: el.querySelector(".standard-price")?.textContent ?? null,
    })),
  );

  for (const c of cards) {
    const price = c.priceText ? parsePrice(c.priceText) : null;
    if (!c.href || price === null) {
      console.warn("skipped card:", c);
      continue;
    }
    prices[`instar-${sha256(c.href).slice(0, 12)}.json`] = price;
  }
  console.log(`${url}: ${cards.length} cards`);
  await politeDelay();
}
await browser.close();

await mkdir(`data/catalog/${day}`, { recursive: true });
await writeFile(`data/catalog/${day}/instar.json`, JSON.stringify(prices, null, 2));
console.log(`saved ${Object.keys(prices).length} prices to data/catalog/${day}/instar.json`);