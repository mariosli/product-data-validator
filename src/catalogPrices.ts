import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { SHOPS } from "./shops.js";
import { USER_AGENT, politeDelay, sha256 } from "./helpers.js";
import { parsePrice } from "./price.js";

const day = new Date().toISOString().slice(0, 10);
await mkdir(`data/catalog/${day}`, { recursive: true });
const browser = await chromium.launch();

for (const shop of SHOPS) {
  const page = await browser.newPage({ userAgent: USER_AGENT });
  const prices: Record<string, number> = {};
  const { card, price } = shop.catalog;

  for (const url of shop.categoryPages) {
    const res = await page.goto(url, { waitUntil: "domcontentloaded" });
    if (res?.status() !== 200) throw new Error(`${url} returned ${res?.status()}`);
    // the Svijet Medija grid is built by JS, so wait until prices are really there
    await page.waitForFunction(
      (sel) => document.querySelectorAll(sel).length >= 20,
      `${card} ${price}`,
      { timeout: 20_000 },
    );

    const cards = await page.locator(card).evaluateAll(
      (els, { linkPattern, price }) =>
        els.map((el) => ({
          href: el.querySelector<HTMLAnchorElement>(`a[href*="${linkPattern}"]`)?.href ?? null,
          priceText: el.querySelector(price)?.textContent ?? null,
        })),
      { linkPattern: shop.linkPattern, price },
    );

    for (const c of cards) {
      const p = c.priceText ? parsePrice(c.priceText) : null;
      if (!c.href || p === null) {
        console.warn(`${shop.id} skipped card:`, c);
        continue;
      }
      prices[`${shop.id}-${sha256(c.href).slice(0, 12)}.json`] = p;
    }
    console.log(`${shop.id} ${url}: ${cards.length} cards`);
    await politeDelay();
  }

  await writeFile(`data/catalog/${day}/${shop.id}.json`, JSON.stringify(prices, null, 2));
  console.log(`${shop.id}: saved ${Object.keys(prices).length} prices`);
  await page.close();
}
await browser.close();