/** 2p for rounding. Some suppliers round every line. */
const TOLERANCE_PENCE = 2;

export function totalIsOut(net: number | null, vat: number | null, total: number | null): boolean {
  if (net === null || total === null) return false;
  return Math.abs(net + (vat ?? 0) - total) > TOLERANCE_PENCE;
}
