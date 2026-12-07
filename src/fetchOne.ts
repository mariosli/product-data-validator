import { chromium } from "playwright";
import { findProduct } from "./helpers.js";

const url = process.argv[2];
if (!url) throw new Error("Usage: npx tsx src/fetchOne.ts <product-url>");

const browser = await chromium.launch();
const page = await browser.newPage({
  userAgent: "product-data-validator/0.1 (+https://github.com/mariosli/product-data-validator)",
});

const res = await page.goto(url, { waitUntil: "domcontentloaded" });
console.log("status:", res?.status());
console.log("title:", await page.title());

const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
console.log("json-ld blocks:", blocks.length);
const product = findProduct(blocks);
if (!product) throw new Error(`No Product JSON-LD on ${url}`);
console.log(JSON.stringify({ name: product.name, sku: product.sku, brand: product.brand, offers: product.offers }, null, 2));

await browser.close();