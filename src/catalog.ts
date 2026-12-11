import { readFile } from "node:fs/promises";
import { z } from "zod";
import { SHOPS } from "./shops.js";

const Catalog = z.record(z.string(), z.number().positive());

// Catalog prices of all shops for one day, keyed by snapshot file name
export async function loadCatalog(day: string): Promise<Record<string, number>> {
  const all: Record<string, number> = {};
  for (const shop of SHOPS) {
    const prices = Catalog.parse(JSON.parse(await readFile(`data/catalog/${day}/${shop.id}.json`, "utf8")));
    Object.assign(all, prices);
  }
  return all;
}