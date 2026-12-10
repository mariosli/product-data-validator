import { z } from "zod";

export const Listing = z
  .object({
    brand: z.string().min(1),
    model: z.string().min(1),
    ramGb: z.number().int().positive().nullable(),
    storageGb: z.number().int().positive().nullable(),
    priceEur: z.number().positive().nullable(),
    color: z.string().min(1).nullable(),
  })
  .strict();
export type Listing = z.infer<typeof Listing>;

// One product page as saved by the snapshot script. Raw and untrusted.
export const PageSnapshot = z
  .object({
    shop: z.enum(["svijetmedija", "instar"]),
    url: z.url(),
    fetchedAt: z.iso.datetime(),
    contentHash: z.string().regex(/^[a-f0-9]{64}$/),
    jsonLd: z.record(z.string(), z.unknown()),
    text: z.string().min(200),
  })
  .strict();
export type PageSnapshot = z.infer<typeof PageSnapshot>;