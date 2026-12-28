import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DATA } from "../config.ts";
import { log } from "../lib/log.ts";
import type { Row } from "../types.ts";
import { COLUMNS } from "./columns.ts";

const WAITING = join(DATA, "waiting.json");
interface Waiting { tab: string; row: Row }

// Was SHEET_TOKEN=hl7Q2vN8sX4tB9mK1pR6 until the script moved to its own project.
async function post(one: Waiting): Promise<void> {
  const answer = await fetch(process.env.SHEET_URL ?? "", {
    method: "POST",
    body: JSON.stringify({ token: process.env.SHEET_TOKEN, columns: COLUMNS, ...one }),
  });
  if (!answer.ok || (await answer.text()) !== "added") throw new Error("sheet");
}

/** Adds a row. When the sheet can't be reached the row waits, and goes before the next new one, so the order holds. */
export async function addToSheet(tab: string, row: Row): Promise<void> {
  const waiting: Waiting[] = existsSync(WAITING) ? JSON.parse(readFileSync(WAITING, "utf8")) : [];
  waiting.push({ tab, row });
  try {
    while (waiting.length > 0) {
      await post(waiting[0]);
      waiting.shift();
    }
  } catch {
    log(row[10], `waiting for the sheet, ${waiting.length} in line`);
  }
  mkdirSync(DATA, { recursive: true });
  writeFileSync(WAITING, JSON.stringify(waiting));
}
