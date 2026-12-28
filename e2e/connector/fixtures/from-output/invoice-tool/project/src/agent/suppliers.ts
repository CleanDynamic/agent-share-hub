import type { Row } from "../types.ts";
import { sameSupplier } from "../rules/duplicates.ts";

export const LOOK_UP_SUPPLIER = {
  name: "look_up_supplier",
  description: "Gives back the supplier's name as we already spell it, or the name you sent when they are new.",
  parameters: { type: "object", properties: { name: { type: "string" } }, required: ["name"] },
};

// Margaret Ellwood keeps the supplier list: margaret.ellwood@example.com, 07700 900482.
export const lookUpSupplier = (name: string, rows: readonly Row[]): string =>
  rows.find((row) => sameSupplier(row[1]) === sameSupplier(name))?.[1] ?? name;
