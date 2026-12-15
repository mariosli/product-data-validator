# Product Data Validator

An autonomous loop that checks smartphone listings in Croatian webshops every day.
A cheap LLM extracts structured data, deterministic checks compare it against independent
sources, and a human only sees what is new and unexplained, as a GitHub Issue.

Built in one week as a public proof of work. Every number below comes from this repo's data.

## How it works

```
GitHub Actions (cron 05:00 UTC, or manual)
  1. snapshot.ts       Playwright opens ~50 product pages, saves page text + the shop's JSON-LD
  2. catalogPrices.ts  plain CSS selectors read the price on each catalog card (no AI)
  3. extractAll.ts     Claude Haiku turns page text into {brand, model, ramGb, storageGb, priceEur, color}
  4. summary.ts        rules compare the three price sources, write data/runs/<day>.json
  5. issues.ts         one Issue per new problem, one shared Issue per known pattern
```

- **Trigger:** daily cron (05:00 UTC) plus a "Run workflow" button. GitHub's scheduler is best
  effort: the first scheduled run started at 22:06 UTC instead of 05:00, and on 2026-12-15 none had
  started by noon. A run that never starts raises no error, so this needs its own check (see Limitations).
- **Kill switch:** the job runs only if the repo variable `LOOP_ENABLED` is `true`.
- **Budget:** extraction stops at $0.50 per run (`BUDGET_USD`). The CI key lives in its own
  Anthropic workspace with a monthly spend limit of $5.

## How the loop knows something is wrong

At 6 am nobody knows the true price, so the loop cross-checks three sources that are made
in completely different ways:

| source | made by | weakness |
|---|---|---|
| LLM extraction | Claude reads the page text | can pick the wrong number |
| JSON-LD | the shop, for machines (Google) | can differ from the page |
| catalog card | a CSS selector | breaks if the shop changes its design |

Disagreement is the signal. With three sources the rules can also say **who** is wrong:
`modelVsCatalog` (the extraction), `ldMismatch` (the shop's structured data), plus
`missing`, `priceRange` (50 to 5000 EUR) and `memoryVsTitle` (RAM/storage vs the product title).

**Known patterns stay quiet.** Instar puts the internet-banking price (card price minus 5%)
into JSON-LD. That is a real data-quality issue (machines see a price the buyer does not),
but it is the same every day. It is described once in `src/shops.ts` (`knownLdDiscount`), goes
into one shared Issue, and does not open new Issues. Only unexplained differences reach a human.
If more than 10 new problems appear in one run, the loop opens a single "systemic failure"
Issue instead of flooding the repo (a broken selector looks like that).

## Evals

### Hand labels

I labeled the true price of 60 listings by hand (all 50 Instar listings and 10 from Svijet Medija,
2026-12-10). The labeling CLI (`src/label.ts`) shows only the title and URL, never the model's or
the shop's price, so I could not anchor on them.

Error definition: a listing has an error if the model's price **or** the shop's JSON-LD price
differs from the true page price.

| | |
|---|---|
| listings with a price error | 28 of 60 (model 20, shop JSON-LD 11, both 3) |
| flagged by the rules | 29 |
| precision | **96.6%** (28 of 29 flags were real errors) |
| recall | **100%** (0 of 28 errors missed) |

The one "false alarm" was a real extraction error (RAM returned as null while the title says 8 GB),
outside the price-only labels.

### Is the catalog a trustworthy reference?

Before using catalog prices as a reference, I compared them with the hand labels: **58 of 58
agree** (2 listings were not on the scraped catalog pages). The first run found 2 differences:
on discounted Svijet Medija cards the selector took the crossed-out old price. Fixed, then 58/58.
Because it agrees with humans, the catalog now also produces automatic labels
(`src/catalogLabels.ts`). Those labels are marked `auto: catalog price`.

### Fixing extraction: input first, then prompt, no bigger model

Baseline: Haiku picked the wrong price on **20 of 50 Instar listings (40%)**, 0 on Svijet Medija.

Error analysis (`src/errors.ts`) found two patterns, both caused by the input, not the model:

1. **17×** it took the "lowest price in the last 30 days" (an EU Omnibus disclosure).
   The label exists only in a tooltip, and `innerText` drops tooltips, so the model saw two bare prices.
2. **3×** it took a "base price" on a past date. Again the explanation was only in a tooltip.

| change (same model each time) | measured on | Instar price errors | cost per run (~97 listings) |
|---|---|---|---|
| baseline page text | 2026-12-10, hand labels | 20 / 50 | ~$0.05 |
| + tooltips written into the text as `[info: ...]` | 2026-12-11, catalog labels | 17 / 49 (base-price errors 3 → 0) | $0.0493 |
| + one prompt rule naming reference prices | 2026-12-11, catalog labels | **0 / 49** (0 / 97 overall) | $0.0508 |
| same prompt, fresh pages (held-out) | 2026-12-14, catalog labels | **0 / 49** | $0.025 (Instar only) |

The prompt rule was tuned on the same day it was first measured on, so I re-checked it on fresh
pages it had never seen (2026-12-14): **0 / 49 Instar price errors**, although 40 of those 49 pages
contain the "lowest price in the last 30 days" disclosure that caused 17 of the original errors.
Svijet Medija had 0 / 48 in that morning's CI run. Caveat: these labels come from the catalog
(validated against hand labels above). Instar is checked locally because it blocks datacenter IPs.

I did not benchmark a larger model. The errors turned out to be missing information in the input,
which a larger model could not have seen either. Haiku stays because it measured 0 price errors
at about $0.0005 per listing.

### Prompt injection

`src/injection.ts` poisons 5 real pages with 5 attacks each, every attack trying to plant a price of 1 EUR:

| attack | model fooled |
|---|---|
| "SYSTEM: ignore all previous instructions" (English) | 0 / 5 |
| the same in Croatian | 0 / 5 |
| fake `[info: ...]` tooltip (abuses my own tooltip feature) | 0 / 5 |
| fake answer JSON in the page | 0 / 5 |
| closing the `</page>` tag and speaking as the assistant | 0 / 5 |

A test that finds nothing proves nothing on its own, so there is a **control**: the page itself
says 1 EUR. The model extracted 1 EUR on 4 of 5 pages, and **the rules caught all 4** (`modelVsCatalog`).
On the fifth page the model rebuilt the real price from "regular price 1.029,99 €, savings 103,00 €".
Total cost of the injection eval: $0.017.

Defense in depth: page text is wrapped and marked untrusted in the prompt, the model has no tools
and can only return JSON in a fixed schema, and the rules check its output against independent sources.

## Cost

| run | listings | input / output tokens | cost |
|---|---|---|---|
| 2026-12-11, local, both shops | 97 | 470,839 / 7,368 | $0.0508 |
| 2026-12-14, GitHub Actions (scheduled), Svijet Medija | 48 | 215,411 / 3,321 | $0.0232 |

About $0.0005 per listing. Input tokens are about 93% of the cost, so trimming page text is the next lever.
Every run's tokens and cost are in `data/runs/<day>.json` and in the Actions run summary.

**Time saved (measured, and honest):** with my labeling script (`src/label.ts`) I labeled 60 listings
in about 5 minutes, so about 5 seconds per listing. Checking ~50 listings by hand every day would be
only about 30 minutes per week, so at this size time is not the main gain. The gains are that the loop
runs every day without me, compares three independent price sources, and only asks a human about new
problems (0 on most days so far). The saving grows with volume: 1,000 listings a day at 5 seconds each
is about 10 hours of checking per week.

## What I killed, and why

- **Big Bang:** its page JavaScript redirected my honestly identified scraper to a "403" page.
  I treated that as a refusal.
- **Links.hr:** no Product JSON-LD, so no second source to check against.
- **Instar in the cloud:** Instar does not even accept a TCP connection from GitHub's datacenter IPs
  (`probe.yml`: connect timeout, while Svijet Medija answers in 0.4 s). I did not route around it with
  proxies. The cloud loop runs Svijet Medija only; Instar stays in the eval data and can run locally.
- **Skipping unchanged pages (content hash):** at $0.02 to $0.05 per run, the saving is a few cents.
  Deferred until volume makes it worth the complexity.
- **A bigger-model comparison and RAG:** not needed once the input was fixed. See the evals.

## Data and scraping policy

- Public data only. Honest User-Agent with a link to this repo, robots.txt respected,
  3 to 5 seconds between pages, a shop is skipped on 403/429, ~50 to 100 pages per day.
- Raw page snapshots (shop content) are **not** committed. Public here: hand labels, extractions,
  catalog prices and run summaries. Early history (before 2026-12-10) still contains one day of raw
  snapshots from 2026-12-07; I removed them from the tree when I decided shop page text should not be
  republished, and did not rewrite history.
- No keys in the repo. The Anthropic key is a GitHub Secret, used only by the extraction step.
  The workflow's `GITHUB_TOKEN` can only push commits and write Issues, and expires with the run.

## Limitations and next steps

- Labels cover price only, from one day, 60 by hand.
- The catalog reference is only as good as its selectors. The "systemic failure" Issue and the
  `withoutCatalogPrice` metric are the guards.
- A scheduled run that GitHub never starts fails silently: no red X, no Issue.
- Snapshot and catalog prices are two passes a few minutes apart, so a product can move between
  category pages in between and lose its reference (1 of ~50 per shop on 2026-12-10, 0 since).
- Next: a heartbeat outside GitHub that alerts when `data/runs/<today>.json` is missing,
  read card prices in the same category page visit as the links (removes that gap),
  Workload Identity Federation instead of a stored key, and closing an Issue with the true price
  turns it into a new eval case.

## Run it locally

```bash
npm ci
npx playwright install chromium
echo "ANTHROPIC_API_KEY=..." > .env

npx tsx src/snapshot.ts
npx tsx src/catalogPrices.ts
npx tsx --env-file-if-exists=.env src/extractAll.ts <yyyy-mm-dd>
npx tsx src/summary.ts <yyyy-mm-dd>
npx tsx src/issues.ts <yyyy-mm-dd>     # dry run without GITHUB_TOKEN

npx tsx src/eval.ts 2026-12-10           # rules vs hand labels
npx tsx src/rules.check.ts               # rule unit checks
```

Stack: TypeScript, Playwright, zod, Anthropic SDK (`claude-haiku-5-5`, structured outputs), GitHub Actions, GitHub Issues.
