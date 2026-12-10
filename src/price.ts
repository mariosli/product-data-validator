// Shop price text to a number. Handles both decimal styles:
// "149,00 €" -> 149, "1.299,00 €" -> 1299, "565.99€" -> 565.99, "1,299.99€" -> 1299.99
export function parsePrice(text: string): number | null {
  const digits = text.match(/\d[\d.,]*/)?.[0];
  if (!digits) return null;
  // a "." or "," followed by exactly 2 digits at the end is the decimal separator
  const decimal = digits.match(/[.,](\d{2})$/)?.[1];
  const whole = (decimal ? digits.slice(0, -3) : digits).replace(/[.,]/g, "");
  const n = Number(decimal ? `${whole}.${decimal}` : whole);
  return Number.isFinite(n) && n > 0 ? n : null;
}