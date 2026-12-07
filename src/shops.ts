export type Shop = {
  id: "svijetmedija" | "instar";
  categoryPages: string[];
  linkPattern: string;
};

export const SHOPS: Shop[] = [
  {
    id: "svijetmedija",
    categoryPages: [
      "https://www.svijet-medija.hr/gg/88/mobiteli?cp[0]=grupa%3ASmartphone%20mobiteli&page=1",
      "https://www.svijet-medija.hr/gg/88/mobiteli?cp[0]=grupa%3ASmartphone%20mobiteli&page=2",
    ],
    linkPattern: "/art/",
  },
  {
    id: "instar",
    categoryPages: [
      "https://www.instar-informatika.hr/mobiteli/10/",
      "https://www.instar-informatika.hr/mobiteli/10/?p=2&s=24",
    ],
    linkPattern: "/product/",
  },
];