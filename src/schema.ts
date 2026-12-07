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