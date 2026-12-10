import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import { PageSnapshot } from "./schema.js";
import { extractListing, MODEL } from "./extract.js";

const BUDGET_USD = 0.5; // hard stop for one run; a normal run costs ~0.04

const day = process.argv[2];
if (!day) throw new Error("Usage: npx tsx --env-file-if-exists=.env src/extractAll.ts <yyyy-mm-dd>");

const inDir = `data/snapshots/${day}`;
const outDir = `data/extractions/${day}`;
await mkdir(outDir, { recursive: true });

const files = (await readdir(inDir)).filter((f) => f.endsWith(".json"));
let ok = 0;
let failed = 0;
let inputTokens = 0;
let outputTokens = 0;
let costUsd = 0;
const started = Date.now();

for (const f of files) {
  if (costUsd >= BUDGET_USD) {
    console.error(`budget of ${BUDGET_USD} USD reached, stopping`);
    break;
  }
  try {
    const snap = PageSnapshot.parse(JSON.parse(await readFile(`${inDir}/${f}`, "utf8")));
    const r = await extractListing(snap);
    await writeFile(`${outDir}/${f}`, JSON.stringify({ url: snap.url, shop: snap.shop, model: MODEL, ...r }, null, 2));
    ok++;
    inputTokens += r.inputTokens;
    outputTokens += r.outputTokens;
    costUsd += r.costUsd;
    const l = r.listing;
    console.log(`ok   ${f}  ${l.brand} ${l.model}  ${l.ramGb}/${l.storageGb} GB  ${l.priceEur} EUR`);
  } catch (err) {
    failed++;
    console.warn(`FAIL ${f}: ${(err as Error).message}`);
  }
}

console.table([{
  model: MODEL,
  files: files.length,
  ok,
  failed,
  inputTokens,
  outputTokens,
  costUsd: Number(costUsd.toFixed(4)),
  seconds: Math.round((Date.now() - started) / 1000),
}]);
if (ok < files.length) process.exitCode = 1;