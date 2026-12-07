import { mkdir, writeFile } from "node:fs/promises";
import { chromium, type Page } from "playwright";
import { SHOPS, type Shop } from "./shops.js";
import { PageSnapshot } from "./schema.js";
import { USER_AGENT, politeDelay, sha256, pageText, findProduct } from "./helpers.js";

type Outcome = "saved" | "notPhone" | "noProduct" | "error" | "blocked";

const limit = Number(process.argv[2] ?? Infinity);
const outDir = `data/snapshots/${new Date().toISOString().slice(0, 10)}`;

async function open(page: Page, url: string): Promise<number> {
  const res = await page.goto(url, { waitUntil: "domcontentloaded" });
  return res?.status() ?? 0;
}

async function collectLinks(page: Page, shop: Shop): Promise<string[] | "blocked"> {
  const links = new Set<string>();
  for (const categoryUrl of shop.categoryPages) {
    const status = await open(page, categoryUrl);
    if (status === 403 || status === 429) return "blocked";
    await page.waitForFunction(
      (pattern) => document.querySelectorAll(`a[href*="${pattern}"]`).length >= 20,
      shop.linkPattern,
      { timeout: 20_000 },
    );
    const hrefs = await page.locator("a[href]").evaluateAll(
      (as) => as.map((a) => (a as HTMLAnchorElement).href),
    );
    for (const h of hrefs) if (h.includes(shop.linkPattern)) links.add(h);
    await politeDelay();
  }
  return [...links];
}

async function snapshotOne(page: Page, shop: Shop, url: string): Promise<Outcome> {
  const status = await open(page, url); // product JSON-LD is in the server HTML for both shops
  if (status === 403 || status === 429) return "blocked";
  if (status !== 200) return "error";

  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const product = findProduct(blocks);
  if (!product) return "noProduct";
  if (!/^mobitel/i.test(String(product.name ?? ""))) return "notPhone";

  const text = await pageText(page);
  const result = PageSnapshot.safeParse({
    shop: shop.id,
    url,
    fetchedAt: new Date().toISOString(),
    contentHash: sha256(text),
    jsonLd: product,
    text,
  });
  if (!result.success) return "error";

  const file = `${outDir}/${shop.id}-${sha256(url).slice(0, 12)}.json`;
  await writeFile(file, JSON.stringify(result.data, null, 2));
  return "saved";
}

await mkdir(outDir, { recursive: true });
const browser = await chromium.launch();
const summary: Record<string, string | number>[] = [];

for (const shop of SHOPS) {
  const page = await browser.newPage({ userAgent: USER_AGENT });
  const counts: Record<Outcome, number> = { saved: 0, notPhone: 0, noProduct: 0, error: 0, blocked: 0 };
  let links: string[] | "blocked";
  try {
    links = await collectLinks(page, shop);
  } catch (err) {
    console.warn(`could not collect links for ${shop.id}: ${(err as Error).message}`);
    links = [];
  }

  if (links === "blocked") {
    counts.blocked = 1;
  } else {
    for (const url of links.slice(0, limit)) {
      let outcome: Outcome;
      try {
        outcome = await snapshotOne(page, shop, url);
      } catch (err) {
        console.warn(`error on ${url}: ${(err as Error).message}`);
        outcome = "error";
      }
      counts[outcome]++;
      console.log(`${shop.id} ${outcome} ${url}`);
      if (outcome === "blocked") break;
      await politeDelay();
    }
  }
  summary.push({ shop: shop.id, links: links === "blocked" ? 0 : links.length, ...counts });
  await page.close();
}

await browser.close();
console.table(summary);
if (summary.some((s) => s.blocked !== 0 || s.saved === 0)) process.exitCode = 1;