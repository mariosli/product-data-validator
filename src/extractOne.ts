import { readFile } from "node:fs/promises";
import { PageSnapshot } from "./schema.js";
import { extractListing } from "./extract.js";

const file = process.argv[2];
if (!file) throw new Error("Usage: npx tsx --env-file-if-exists=.env src/extractOne.ts <snapshot.json>");

const snap = PageSnapshot.parse(JSON.parse(await readFile(file, "utf8")));
console.log(await extractListing(snap));