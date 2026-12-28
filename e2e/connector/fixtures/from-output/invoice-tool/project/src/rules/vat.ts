const RATES = [0, 5, 20];

/** True when the VAT is not 0%, 5% or 20% of the net, give or take a penny. */
export function vatIsOdd(net: number | null, vat: number | null): boolean {
  if (net === null || vat === null) return false;
  return !RATES.some((rate) => Math.abs((net * rate) / 100 - vat) <= 1);
}
