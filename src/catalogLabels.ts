import { readdir, readFile, writeFile } from "node:fs/promises";
import { z } from "zod";
import { SHOPS } from "./shops.js";

const Catalog = z.record(z.string(), z.number().positive());
const day = process.argv[2];
if (!day) throw new Error("Usage: npx tsx src/catalogLabels.ts <yyyy-mm-dd>");

// catalog prices of both shops, keyed by snapshot file name
const catalog: Record<string, number> = {};
for (const shop of SHOPS) {
  const prices = Catalog.parse(JSON.parse(await readFile(`data/catalog/${day}/${shop.id}.json`, "utf8")));
  Object.assign(catalog, prices);
}

const labels: Record<string, { truePriceEur: number; note: string }> = {};
let missing = 0;
for (const file of await readdir(`data/snapshots/${day}`)) {
  const price = catalog[file];
  if (price === undefined) {
    missing++;
    continue;
  }
  labels[file] = { truePriceEur: price, note: "auto: catalog price" };
}

// flag "wx" = create only: fails if the file exists, so hand labels are never overwritten
await writeFile(`data/labels/${day}.json`, JSON.stringify(labels, null, 2), { flag: "wx" });
console.log(`${Object.keys(labels).length} labels from catalog, ${missing} snapshots without a catalog price`);