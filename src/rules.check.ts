import { memoryInTitle, checkListing } from "./rules.js";
import type { Listing, PageSnapshot } from "./schema.js";

console.log(memoryInTitle("Mobitel Xiaomi Redmi 17, 6.9\" 120Hz, 4GB RAM, 128GB Memorija, Green")); // [4, 128]
console.log(memoryInTitle("Mobitel Smartphone Apple iPhone 18 Pro Max 2TB - Silver"));             // [2048]

// A fake page: change shop and JSON-LD price per case
function page(shop: "instar" | "svijetmedija", ldPrice: string): PageSnapshot {
  return {
    shop,
    url: "https://example.com/x",
    fetchedAt: "2026-12-07T00:00:00.000Z",
    contentHash: "a".repeat(64),
    jsonLd: { name: "Mobitel Test, 8GB RAM, 256GB Memorija", offers: { price: ldPrice } },
    text: "x".repeat(300),
  };
}
const phone = (priceEur: number, storageGb = 256): Listing =>
  ({ brand: "Test", model: "Phone", ramGb: 8, storageGb, priceEur, color: "Black" });

// [description, flags we got, rules we expect]
const cases: [string, ReturnType<typeof checkListing>, string[]][] = [
  ["all agree",                       checkListing(phone(259), page("instar", "259"), 259),          []],
  ["Instar JSON-LD -5% (known)",      checkListing(phone(259), page("instar", "246.05"), 259),       ["knownLdDiscount"]],
  ["model took the wrong price",      checkListing(phone(159), page("instar", "209"), 209),          ["modelVsCatalog"]],
  ["JSON-LD wrong in a new way",      checkListing(phone(259), page("instar", "200"), 259),          ["ldMismatch"]],
  ["-5% at a shop without the rule",  checkListing(phone(259), page("svijetmedija", "246.05"), 259), ["ldMismatch"]],
  ["no catalog price, -5% vs model",  checkListing(phone(259), page("instar", "246.05"), null),      ["knownLdDiscount"]],
  ["storage wrong vs title",          checkListing(phone(300, 128), page("instar", "300"), 300),     ["memoryVsTitle"]],
];
for (const [name, flags, want] of cases) {
  const got = flags.map((f) => f.rule);
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(ok ? "ok  " : "FAIL", name, ok ? "" : `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
}