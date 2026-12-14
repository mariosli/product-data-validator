import { readFile } from "node:fs/promises";
import { z } from "zod";

const Run = z.object({
  day: z.string(),
  problems: z.array(
    z.object({
      file: z.string(),
      url: z.string(),
      shop: z.string(),
      rule: z.string(),
      detail: z.string(),
      known: z.boolean(),
    }),
  ),
});
type Problem = z.infer<typeof Run>["problems"][number];
type Wanted = { key: string; title: string; body: string };

// More new problems than this in one run = something systemic broke (e.g. a selector).
// Then we open one issue for the run instead of flooding the repo.
const MAX_NEW_ISSUES = 10;

const day = process.argv[2];
if (!day) throw new Error("Usage: npx tsx src/issues.ts <yyyy-mm-dd>");
const run = Run.parse(JSON.parse(await readFile(`data/runs/${day}.json`, "utf8")));

// Set by GitHub Actions. Without them we only print what we would do.
const token = process.env.GITHUB_TOKEN;
const repo = process.env.GITHUB_REPOSITORY; // "owner/name"
const api = process.env.GITHUB_API_URL ?? "https://api.github.com";
const dryRun = !token || !repo;
if (dryRun) console.log("No GITHUB_TOKEN or GITHUB_REPOSITORY: dry run, nothing is sent\n");

async function github(method: string, path: string, body?: unknown): Promise<any> {
  const res = await fetch(`${api}/repos/${repo}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "product-data-validator",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

// Every loop issue title starts with "[loop] [key]", so the loop can find its own open issues
const keyOf = (title: string) => title.match(/^\[loop\] \[([^\]]+)\]/)?.[1];

async function openLoopIssues(): Promise<Map<string, number>> {
  const byKey = new Map<string, number>();
  for (let page = 1; ; page++) {
    const batch: any[] = await github("GET", `/issues?state=open&per_page=100&page=${page}`);
    for (const issue of batch) {
      const key = issue.pull_request ? undefined : keyOf(issue.title); // this list includes PRs
      if (key) byKey.set(key, issue.number);
    }
    if (batch.length < 100) return byKey;
  }
}

const line = (p: Problem) => `- ${p.detail}: ${p.url}`;
const wanted: Wanted[] = [];

// 1. New problems: one issue each, or one for the whole run if there are too many
const fresh = run.problems.filter((p) => !p.known);
if (fresh.length > MAX_NEW_ISSUES) {
  wanted.push({
    key: `run/${day}`,
    title: `[loop] [run/${day}] ${fresh.length} new problems in one run, check for a systemic failure`,
    body: `The loop found ${fresh.length} new problems on ${day}. That many at once usually means a broken selector or prompt, not ${fresh.length} wrong listings.\n\n${fresh.map((p) => `- ${p.rule}: ${p.detail}: ${p.url}`).join("\n")}`,
  });
} else {
  for (const p of fresh) {
    wanted.push({
      key: `${p.file}/${p.rule}`,
      title: `[loop] [${p.file}/${p.rule}] ${p.detail}`,
      body: `Found by the loop on ${day}.\n\n- shop: ${p.shop}\n- page: ${p.url}\n- rule: ${p.rule}\n- detail: ${p.detail}\n\nOpen the page, check the real price, and close this issue with a comment saying what was wrong.`,
    });
  }
}

// 2. Known patterns: one issue per shop and rule, rewritten on every run
const groups = new Map<string, Problem[]>();
for (const p of run.problems.filter((p) => p.known)) {
  const key = `known/${p.shop}/${p.rule}`;
  groups.set(key, [...(groups.get(key) ?? []), p]);
}
for (const [key, list] of groups) {
  wanted.push({
    key,
    title: `[loop] [${key}] ${list.length} listings on ${day}`,
    body: `A known, explained pattern (see knownLdDiscount in src/shops.ts). Updated by the loop on ${day}.\n\n${list.map(line).join("\n")}`,
  });
}

// 3. Create what is not open yet; refresh known patterns; leave open new-problem issues alone
const existing = dryRun ? new Map<string, number>() : await openLoopIssues();
const counts = { created: 0, updated: 0, alreadyOpen: 0 };
for (const w of wanted) {
  const number = existing.get(w.key);
  if (number === undefined) {
    if (!dryRun) await github("POST", "/issues", { title: w.title, body: w.body });
    console.log(`create  ${w.title}`);
    counts.created++;
  } else if (w.key.startsWith("known/")) {
    if (!dryRun) await github("PATCH", `/issues/${number}`, { title: w.title, body: w.body });
    console.log(`update  #${number} ${w.title}`);
    counts.updated++;
  } else {
    console.log(`open    #${number} ${w.key} (a human already has it)`);
    counts.alreadyOpen++;
  }
}
console.table([counts]);