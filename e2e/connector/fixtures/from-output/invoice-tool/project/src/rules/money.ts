/** Everything is counted in pence, so nothing drifts. Null is "not on the page". */
export function readMoney(text: string): number | null {
  const clean = text.replace(/[£€$,\s]/g, "").replace(/^\((.*)\)$/, "-$1");
  if (!/^-?\d+(\.\d+)?$/.test(clean)) return null;
  // Half a penny goes up, away from zero. 1.005 is 1.01.
  const [whole, part = ""] = clean.replace("-", "").split(".");
  const digits = part.padEnd(3, "0");
  const pence = Number(whole) * 100 + Number(digits.slice(0, 2)) + (Number(digits[2]) >= 5 ? 1 : 0);
  return clean.startsWith("-") ? -pence : pence;
}

/** Two places and no currency sign, so the sheet can add it up. */
export function writeMoney(pence: number | null): string {
  if (pence === null) return "";
  const size = Math.abs(pence);
  return `${pence < 0 ? "-" : ""}${Math.floor(size / 100)}.${String(size % 100).padStart(2, "0")}`;
}
