import { readFile } from "node:fs/promises";
import { z } from "zod";

const Labels = z.record(z.string(), z.object({ truePriceEur: z.number().positive(), note: z.string() }).strict());
const Catalog = z.record(z.string(), z.number().positive());

const day = process.argv[2];
if (!day) throw new Error("Usage: npx tsx src/catalogCheck.ts <yyyy-mm-dd>");
const labels = Labels.parse(JSON.parse(await readFile(`data/labels/${day}.json`, "utf8")));
const catalog = Catalog.parse(JSON.parse(await readFile(`data/catalog/${day}/instar.json`, "utf8")));

let agree = 0, differs = 0, missing = 0;
for (const [file, label] of Object.entries(labels)) {
  if (!file.startsWith("instar-")) continue;
  const price = catalog[file];
  if (price === undefined) {
    missing++;
    console.log(`MISSING  ${file}`);
  } else if (Math.abs(price - label.truePriceEur) > 0.01) {
    differs++;
    console.log(`DIFFERS  ${file}  label ${label.truePriceEur}, catalog ${price}  ${label.note}`);
  } else {
    agree++;
  }
}
console.table([{ agree, differs, missing }]);