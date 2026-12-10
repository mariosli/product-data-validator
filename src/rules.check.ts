import { memoryInTitle, checkListing } from "./rules.js";
import type { PageSnapshot } from "./schema.js";

console.log(memoryInTitle("Mobitel Xiaomi Redmi 17, 6.9\" 120Hz, 4GB RAM, 128GB Memorija, Green")); // [4, 128]
console.log(memoryInTitle("Mobitel Smartphone Apple iPhone 18 Pro Max 2TB - Silver"));             // [2048]

const snap = {
  shop: "instar",
  url: "https://example.com/x",
  fetchedAt: "2026-12-07T00:00:00.000Z",
  contentHash: "a".repeat(64),
  jsonLd: { name: "Mobitel Test, 8GB RAM, 256GB Memorija", offers: { price: "300" } },
  text: "x".repeat(300),
} satisfies PageSnapshot;

// storage is wrong on purpose: title says 256, we claim 128
const wrong = { brand: "Test", model: "Phone", ramGb: 8, storageGb: 128, priceEur: 300, color: "Black" };
console.log(checkListing(wrong, snap)); // expect one memoryVsTitle flag