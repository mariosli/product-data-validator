import { z } from "zod";
import { Listing } from "./schema.js";

const good = { brand: "Samsung", model: "Galaxy A56 5G", ramGb: 8, storageGb: 256, priceEur: 399.99, color: null };
const bad  = { brand: "Samsung", model: "", ramGb: "8", storageGb: 256, priceEur: 399.99, extra: 1 };

console.log("good:", Listing.safeParse(good).success);

const r = Listing.safeParse(bad);
console.log("bad:", r.success);
if (!r.success) console.log(z.prettifyError(r.error));