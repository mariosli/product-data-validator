import { readFile } from "node:fs/promises";
import { z } from "zod";
import { Listing, PageSnapshot } from "./schema.js";

const Labels = z.record(z.string(), z.object({ truePriceEur: z.number().positive(), note: z.string() }).strict());
const day = process.argv[2];
if (!day) throw new Error("Usage: npx tsx src/errors.ts <yyyy-mm-dd>");
const labels = Labels.parse(JSON.parse(await readFile(`data/labels/${day}.json`, "utf8")));

let errors = 0;
for (const [file, label] of Object.entries(labels)) {
  const saved = JSON.parse(await readFile(`data/extractions/${day}/${file}`, "utf8"));
  const price = Listing.parse(saved.listing).priceEur;
  if (price !== null && Math.abs(price - label.truePriceEur) <= 0.01) continue; // model was right
  errors++;

  const snap = PageSnapshot.parse(JSON.parse(await readFile(`data/snapshots/${day}/${file}`, "utf8")));
  console.log(`\n=== ${file}  true ${label.truePriceEur}, model ${price}`);
  if (price === null) {
    console.log("   model returned null");
    continue;
  }

  // Where on the page does the model's number appear? Match "159" and "1.159",
  // but not inside a bigger number like "2159" or "1599".
  const whole = String(Math.trunc(price));
  const dotted = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const escaped = [whole, dotted].map((s) => s.replaceAll(".", "\\.")).join("|");
  const pattern = new RegExp(`(?<![\\d.,])(?:${escaped})(?!\\d|\\.\\d{3})`, "g");

  const hits = [...snap.text.matchAll(pattern)];
  console.log(`   "${whole}" appears ${hits.length}x on the page`);
  for (const m of hits.slice(0, 4)) {
    const i = m.index;
    console.log(`   ...${snap.text.slice(Math.max(0, i - 70), i + 40)}...`);
  }
}
console.log(`\n${errors} model price errors`);