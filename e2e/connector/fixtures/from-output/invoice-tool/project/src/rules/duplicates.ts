import type { Row } from "../types.ts";

/** "Oakfield Paper Ltd" and "OAKFIELD PAPER LIMITED" are one supplier. */
export const sameSupplier = (name: string): string =>
  name.toLowerCase().replace(/\b(ltd|limited|plc|llp)\b\.?/g, "").replace(/[^a-z0-9]/g, "");

/** "OP-1042" and "OP 1042" are one number. */
export const sameNumber = (number: string): string => number.toLowerCase().replace(/[\s-]/g, "");

/** Supplier and number together. Without a number nothing is a duplicate. */
export function isDuplicate(row: Row, rows: readonly Row[]): boolean {
  const [, supplier, number] = row;
  if (!number) return false;
  return rows.some((other) => sameSupplier(other[1]) === sameSupplier(supplier) && sameNumber(other[2]) === sameNumber(number));
}
