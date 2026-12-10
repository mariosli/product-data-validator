import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { z } from "zod";
import { PageSnapshot } from "./schema.js";

const Labels = z.record(
  z.string(),
  z.object({ truePriceEur: z.number().positive(), note: z.string() }).strict(),
);

const rl = createInterface({ input: process.stdin, output: process.stdout });

const day = process.argv[2];
if (!day) throw new Error("Usage: npx tsx src/label.ts <yyyy-mm-dd>");

const labelFile = `data/labels/${day}.json`;
await mkdir("data/labels", { recursive: true });
const labels = existsSync(labelFile) ? Labels.parse(JSON.parse(await readFile(labelFile, "utf8"))) : {};

// Eval set: every Instar listing + the first 10 Svijet Medija listings
const files = (await readdir(`data/extractions/${day}`)).filter((f) => f.endsWith(".json"));
const evalSet = [
  ...files.filter((f) => f.startsWith("instar-")),
  ...files.filter((f) => f.startsWith("svijetmedija-")).slice(0, 10),
];
const todo = evalSet.filter((f) => !(f in labels));
console.log(`${evalSet.length} in eval set, ${evalSet.length - todo.length} labeled, ${todo.length} to go`);

for (const [i, f] of todo.entries()) {
  const snap = PageSnapshot.parse(JSON.parse(await readFile(`data/snapshots/${day}/${f}`, "utf8")));
  console.log(`\n[${i + 1}/${todo.length}] ${f}`);
  console.log(`  ${String(snap.jsonLd.name)}`);
  console.log(`  ${snap.url}`);

  const answer = (await rl.question("  true price on the page (s = skip, q = quit): ")).trim();
  if (answer === "q") break;
  if (answer === "s") continue;

  const price = Number(answer.replace(",", "."));
  if (!Number.isFinite(price) || price <= 0) {
    console.log("  not a valid price, skipped");
    continue;
  }
  const note = (await rl.question("  note (optional): ")).trim();

  labels[f] = { truePriceEur: price, note };
  await writeFile(labelFile, JSON.stringify(labels, null, 2)); // save after every label
}

rl.close();
console.log(`\nsaved ${Object.keys(labels).length} labels to ${labelFile}`);