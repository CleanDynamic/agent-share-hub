import type { Reading, Row } from "../types.ts";
import { twiceMore } from "../lib/retry.ts";
import { ask, type Turn } from "./model.ts";
import { asReading } from "./schema.ts";
import { MAX_TURNS } from "./settings.ts";
import { lookUpSupplier } from "./suppliers.ts";

/** Reads one file. A scan goes to the model as the picture it is: there is no text recognition step. */
export async function readInvoice(bytes: Buffer, type: string, rows: readonly Row[]): Promise<Reading> {
  const turns: Turn[] = [{ role: "user", parts: [{ inlineData: { mimeType: type, data: bytes.toString("base64") } }, { text: "Read this invoice." }] }];
  let askedAgain = false;
  for (let turn = 0; turn < MAX_TURNS; turn += 1) {
    const said = await twiceMore(() => ask(turns));
    turns.push(said);
    const call = said.parts.find((part) => part.functionCall)?.functionCall;
    if (call) {
      turns.push({ role: "user", parts: [{ functionResponse: { name: call.name, response: { name: lookUpSupplier(call.args.name, rows) } } }] });
      continue;
    }
    const reading = asReading(said.parts.map((part) => part.text ?? "").join(""));
    if (reading) return reading;
    if (askedAgain) break;
    askedAgain = true;
    turns.push({ role: "user", parts: [{ text: "Answer with the JSON only." }] });
  }
  throw new Error("no reading");
}
