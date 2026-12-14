import { appendFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { z } from "zod";
import { Listing, PageSnapshot } from "./schema.js";
import { checkListing } from "./rules.js";
import { loadCatalog } from "./catalog.js";

// What extractAll.ts saves for each listing
const Saved = z.object({
  url: z.url(),
  shop: z.string(),
  model: z.string(),
  listing: Listing,
  inputTokens: z.number(),
  outputTokens: z.number(),
  costUsd: z.number(),
});

type Problem = { file: string; url: string; shop: string; rule: string; detail: string; known: boolean };

const day = process.argv[2];
if (!day) throw new Error("Usage: npx tsx src/summary.ts <yyyy-mm-dd>");

const catalog = await loadCatalog(day);
// This run's snapshots define the run. The extractions folder can hold
// files from an earlier run on the same day, so we never loop over it.
const snapshots = (await readdir(`data/snapshots/${day}`)).filter((f) => f.endsWith(".json"));
if (snapshots.length === 0) throw new Error(`no snapshots for ${day}`);
const extractedFiles = new Set(await readdir(`data/extractions/${day}`));

const run = {
  day,
  model: "",
  snapshots: snapshots.length,
  extracted: 0,
  notExtracted: 0,
  withoutCatalogPrice: 0,
  inputTokens: 0,
  outputTokens: 0,
  costUsd: 0,
  flagCounts: {} as Record<string, number>,
  problems: [] as Problem[],
};

for (const file of snapshots) {
  if (!extractedFiles.has(file)) {
    run.notExtracted++;
    continue;
  }
  const saved = Saved.parse(JSON.parse(await readFile(`data/extractions/${day}/${file}`, "utf8")));
  const snap = PageSnapshot.parse(JSON.parse(await readFile(`data/snapshots/${day}/${file}`, "utf8")));
  run.extracted++;
  run.model = saved.model;
  run.inputTokens += saved.inputTokens;
  run.outputTokens += saved.outputTokens;
  run.costUsd += saved.costUsd;

  const catalogPrice = catalog[file] ?? null;
  if (catalogPrice === null) run.withoutCatalogPrice++;

  for (const flag of checkListing(saved.listing, snap, catalogPrice)) {
    run.flagCounts[flag.rule] = (run.flagCounts[flag.rule] ?? 0) + 1;
    run.problems.push({ file, url: saved.url, shop: saved.shop, rule: flag.rule, detail: flag.detail, known: flag.known ?? false });
  }
}
run.costUsd = Number(run.costUsd.toFixed(4)); // 0.050799999 -> 0.0508

await mkdir("data/runs", { recursive: true });
await writeFile(`data/runs/${day}.json`, JSON.stringify(run, null, 2));

const fresh = run.problems.filter((p) => !p.known);
const markdown = [
  `## Run ${day}`,
  "",
  "| snapshots | extracted | not extracted | without catalog price | model | input tokens | output tokens | cost USD |",
  "|---|---|---|---|---|---|---|---|",
  `| ${run.snapshots} | ${run.extracted} | ${run.notExtracted} | ${run.withoutCatalogPrice} | ${run.model} | ${run.inputTokens} | ${run.outputTokens} | ${run.costUsd} |`,
  "",
  `**New problems: ${fresh.length}**, known patterns: ${run.problems.length - fresh.length}`,
  "",
  ...fresh.map((p) => `- ${p.rule}: ${p.detail} ([page](${p.url}))`),
].join("\n");

console.log(markdown);
// In GitHub Actions, this file is shown on the run's page
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, markdown + "\n");