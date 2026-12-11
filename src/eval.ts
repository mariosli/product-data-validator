import { readFile } from "node:fs/promises";
import { z } from "zod";
import { Listing, PageSnapshot } from "./schema.js";
import { checkListing, jsonLdPrice } from "./rules.js";
import { loadCatalog } from "./catalog.js";

const Labels = z.record(z.string(), z.object({ truePriceEur: z.number().positive(), note: z.string() }).strict());
const day = process.argv[2];
if (!day) throw new Error("Usage: npx tsx src/eval.ts <yyyy-mm-dd>");
const catalog = await loadCatalog(day);
const labels = Labels.parse(JSON.parse(await readFile(`data/labels/${day}.json`, "utf8")));

// null counts as wrong: a missing price is an error too
const differs = (a: number | null, b: number) => a === null || Math.abs(a - b) > 0.01;

let tp = 0, fp = 0, fn = 0, tn = 0;
let modelErrors = 0, shopErrors = 0;

for (const [file, label] of Object.entries(labels)) {
  const snap = PageSnapshot.parse(JSON.parse(await readFile(`data/snapshots/${day}/${file}`, "utf8")));
  const saved = JSON.parse(await readFile(`data/extractions/${day}/${file}`, "utf8"));
  const listing = Listing.parse(saved.listing);

  // the truth (definition B)
  const modelWrong = differs(listing.priceEur, label.truePriceEur);
  const shopWrong = differs(jsonLdPrice(snap), label.truePriceEur);
  const hasError = modelWrong || shopWrong;
  if (modelWrong) modelErrors++;
  if (shopWrong) shopErrors++;

  // what the rules said
  const flags = checkListing(listing, snap, catalog[file] ?? null)
  const flagged = flags.length > 0;

  if (flagged && hasError) tp++;
  else if (flagged && !hasError) fp++;
  else if (!flagged && hasError) fn++;
  else tn++;

  if (flagged !== hasError) {
    const kind = flagged ? "FALSE ALARM" : "MISSED";
    console.log(`${kind}  ${file}  true ${label.truePriceEur}, model ${listing.priceEur}, JSON-LD ${jsonLdPrice(snap)}`);
    for (const f of flags) console.log(`   ${f.rule}: ${f.detail}`);
  }
}

const n = tp + fp + fn + tn;
const precision = tp + fp === 0 ? NaN : tp / (tp + fp);
const recall = tp + fn === 0 ? NaN : tp / (tp + fn);
console.table([{ labeled: n, withError: tp + fn, modelErrors, shopErrors, tp, fp, fn, tn }]);
console.log(`precision ${(precision * 100).toFixed(1)}%  (of the flags, how many were real errors)`);
console.log(`recall    ${(recall * 100).toFixed(1)}%  (of the real errors, how many were flagged)`);