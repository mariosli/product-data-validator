import { createHash } from "node:crypto";
import type { Page } from "playwright";

export const USER_AGENT =
  "product-data-validator/0.1 (+https://github.com/mariosli/product-data-validator)";

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function politeDelay(): Promise<void> {
  const ms = 3000 + Math.random() * 2000; // 3 to 5 seconds
  return sleep(ms);
}

export function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

export async function pageText(page: Page): Promise<string> {
  // Shops explain prices in tooltips ("lowest price in the last 30 days"), and innerText
  // drops them. Write each tooltip into the page as text, right after its icon.
  await page.evaluate(() => {
    const tips = document.querySelectorAll('[data-toggle="tooltip"], [data-bs-toggle="tooltip"]');
    for (const el of tips) {
      const tip = (
        el.getAttribute("data-original-title") ||
        el.getAttribute("data-bs-original-title") ||
        el.getAttribute("title") ||
        ""
      ).trim();
      if (tip) el.insertAdjacentText("afterend", ` [info: ${tip}] `);
    }
  });
  const raw = await page.locator("body").innerText();
  return raw.replace(/\s+/g, " ").trim();
}

export function findProduct(blocks: string[]): any {
  for (const text of blocks) {
    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      continue; // one broken block shouldn't stop us; we fail loudly below if nothing is found
    }
    // Shops use 3 shapes: { "@graph": [...] }, a plain array, or a single object
    const items = Array.isArray(data) ? data : (data["@graph"] ?? [data]);
    const product = items.find((x: any) => x?.["@type"] === "Product");
    if (product) return product;
  }
  return undefined;
}