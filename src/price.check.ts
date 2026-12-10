import { parsePrice } from "./price.js";
const cases: [string, number | null][] = [
  ["149,00 €", 149], ["1.299,00 €", 1299], ["565.99€", 565.99], ["1,299.99€", 1299.99],
  ["149 €", 149], ["1.299 €", 1299], ["Bazna cijena", null],
];
for (const [text, want] of cases) {
  const got = parsePrice(text);
  console.log(got === want ? "ok  " : "FAIL", JSON.stringify(text), "->", got);
}