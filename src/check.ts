import { readdir, readFile } from "node:fs/promises";
import { Listing, PageSnapshot } from "./schema.js";
import { checkListing } from "./rules.js";
import { loadCatalog } from "./catalog.js";

const day = process.argv[2];
if (!day) throw new Error("Usage: npx tsx src/check.ts <yyyy-mm-dd>");

const catalog = await loadCatalog(day);
const files = (await readdir(`data/extractions/${day}`)).filter((f) => f.endsWith(".json"));
const counts: Record<string, number> = {};
let flagged = 0;

for (const f of files) {
  const snap = PageSnapshot.parse(JSON.parse(await readFile(`data/snapshots/${day}/${f}`, "utf8")));
  const saved = JSON.parse(await readFile(`data/extractions/${day}/${f}`, "utf8"));
  const listing = Listing.parse(saved.listing);

  const flags = checkListing(listing, snap, catalog[f] ?? null)
  if (flags.length === 0) continue;

  flagged++;
  console.log(`\n${f}  ${String(snap.jsonLd.name)}`);
  for (const flag of flags) {
    console.log(`   ${flag.rule}${flag.known ? " (known)" : ""}: ${flag.detail}`);
    counts[flag.rule] = (counts[flag.rule] ?? 0) + 1;
  }
}

console.log(`\n${flagged} of ${files.length} listings flagged`);
console.table(counts);