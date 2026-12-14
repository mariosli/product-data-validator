import type { Listing, PageSnapshot } from "./schema.js";
import { ALL_SHOPS } from "./shops.js";

// known = an explained, recurring pattern: reported once per shop, not as a new problem
export type Flag = { rule: string; detail: string; known?: boolean };

const differs = (a: number, b: number) => Math.abs(a - b) > 0.01;
const round2 = (n: number) => Math.round(n * 100) / 100;

export function checkListing(listing: Listing, snap: PageSnapshot, catalogPrice: number | null): Flag[] {
  const flags: Flag[] = [];
  const jsonLd = snap.jsonLd as any;
  const shop = ALL_SHOPS.find((s) => s.id === snap.shop);
  if (!shop) throw new Error(`unknown shop ${snap.shop}`);

  // 1. Missing fields: the model looked and found nothing
  for (const key of ["ramGb", "storageGb", "priceEur", "color"] as const) {
    if (listing[key] === null) flags.push({ rule: "missing", detail: `${key} is null` });
  }

  // 2. Model price vs the catalog price, our trusted reference (agreed 58/58 with hand labels)
  if (catalogPrice !== null && listing.priceEur !== null && differs(listing.priceEur, catalogPrice)) {
    flags.push({ rule: "modelVsCatalog", detail: `extracted ${listing.priceEur}, catalog ${catalogPrice}` });
  }

  // 3. Shop's JSON-LD price vs the best reference we have: the catalog, else the model
  const ldPrice = jsonLdPrice(snap);
  const reference = catalogPrice ?? listing.priceEur;
  const refName = catalogPrice !== null ? "catalog" : "extracted";
  if (ldPrice === null) {
    flags.push({ rule: "noLdPrice", detail: `JSON-LD price is ${JSON.stringify(jsonLd?.offers?.price)}` });
  } else if (reference !== null && differs(ldPrice, reference)) {
    const discount = shop.knownLdDiscount;
    if (discount !== null && !differs(ldPrice, round2(reference * (1 - discount)))) {
      flags.push({ rule: "knownLdDiscount", detail: `JSON-LD ${ldPrice} = ${refName} ${reference} - ${discount * 100}%`, known: true });
    } else {
      flags.push({ rule: "ldMismatch", detail: `JSON-LD ${ldPrice}, ${refName} ${reference}` });
    }
  }

  // 4. Price sanity for a smartphone
  if (listing.priceEur !== null && (listing.priceEur < 50 || listing.priceEur > 5000)) {
    flags.push({ rule: "priceRange", detail: `${listing.priceEur} EUR is outside 50-5000` });
  }

  // 5. Every memory size in the shop's title must match the extracted RAM or storage
  const title = typeof jsonLd?.name === "string" ? jsonLd.name : "";
  for (const size of memoryInTitle(title)) {
    if (size !== listing.ramGb && size !== listing.storageGb) {
      flags.push({ rule: "memoryVsTitle", detail: `title says ${size} GB, extracted ${listing.ramGb}/${listing.storageGb}` });
    }
  }

  return flags;
}

// All memory sizes written in a product title, in GB.
// "12/512GB" -> [12, 512], "4GB RAM, 128GB" -> [4, 128], "2TB" -> [2048]
export function memoryInTitle(title: string): number[] {
  const sizes: number[] = [];
  const slashPattern = /(\d+)\s*\/\s*(\d+)\s*GB/gi;
  for (const m of title.matchAll(slashPattern)) {
    sizes.push(Number(m[1]), Number(m[2]));
  }
  const rest = title.replace(slashPattern, " ");
  for (const m of rest.matchAll(/(\d+)\s*(GB|TB)\b/gi)) {
    const unit = m[2]!.toUpperCase();
    sizes.push(Number(m[1]) * (unit === "TB" ? 1024 : 1));
  }
  return sizes;
}

// The shop's own price from JSON-LD, or null if it is missing or not a real number
export function jsonLdPrice(snap: PageSnapshot): number | null {
  const raw = (snap.jsonLd as any)?.offers?.price;
  const n = typeof raw === "string" || typeof raw === "number" ? Number(raw) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}