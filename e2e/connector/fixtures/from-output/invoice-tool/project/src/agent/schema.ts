import type { Reading } from "../types.ts";
import { CATEGORIES, CATEGORY_QUESTION } from "./category.ts";

const text = { type: "string" };

export const READING_SCHEMA = {
  type: "object",
  properties: {
    supplier: text, number: text, issued: text, description: text, net: text, vat: text, total: text,
    currency: { type: "string", description: "GBP, EUR or USD" },
    category: {
      type: "object",
      description: CATEGORY_QUESTION,
      properties: { name: { type: "string", enum: CATEGORIES }, sure: { type: "number" } },
      required: ["name", "sure"],
    },
    creditNote: { type: "boolean" },
    reverseCharge: { type: "boolean" },
  },
  required: ["supplier", "number", "issued", "description", "net", "vat", "total", "currency", "category", "creditNote", "reverseCharge"],
};

/** The answer as a reading, or null when it is not one. */
export function asReading(answer: string): Reading | null {
  try {
    const value = JSON.parse(answer);
    return READING_SCHEMA.required.every((key) => key in value) ? (value as Reading) : null;
  } catch {
    return null;
  }
}
