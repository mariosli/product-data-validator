export type Shop = {
  id: "svijetmedija" | "instar";
  catalog: { card: string; price: string };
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
    categoryPages: [
      "https://www.instar-informatika.hr/mobiteli/10/",
      "https://www.instar-informatika.hr/mobiteli/10/?p=2&s=24",
    ],
    linkPattern: "/product/",
  },
];