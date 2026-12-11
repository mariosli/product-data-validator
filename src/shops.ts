export type Shop = {
  id: "svijetmedija" | "instar";
  catalog: { card: string; price: string };
    // Known, explained difference: JSON-LD price = catalog price x (1 - this).
  // null = the shop has no such pattern.
  knownLdDiscount: number | null;
  categoryPages: string[];
  linkPattern: string;
};

export const SHOPS: Shop[] = [
  {
    id: "svijetmedija",
    catalog: {
      card: ".product--teaser",
            // the current price: skips the crossed-out old price and the small "Bazna cijena" line
      price: ".product--teaser__content-price > div > div:not(.product--teaser__content-price--sidrena):not(.product--teaser__content-price--old)",
    },
    // JSON-LD carries the price for paying by internet banking: 5% below the card price
    knownLdDiscount: null,
    categoryPages: [
      "https://www.svijet-medija.hr/gg/88/mobiteli?cp[0]=grupa%3ASmartphone%20mobiteli&page=1",
      "https://www.svijet-medija.hr/gg/88/mobiteli?cp[0]=grupa%3ASmartphone%20mobiteli&page=2",
    ],
    linkPattern: "/art/",
  },
  {
    id: "instar",
    catalog: {
      card: ".product-item",
      // the current price; skips the crossed-out "lowest in 30 days" price
      price: ".standard-price",
    },
    // JSON-LD carries the price for paying by internet banking: 5% below the card price
    knownLdDiscount: 0.05,
    categoryPages: [
      "https://www.instar-informatika.hr/mobiteli/10/",
      "https://www.instar-informatika.hr/mobiteli/10/?p=2&s=24",
    ],
    linkPattern: "/product/",
  },
];