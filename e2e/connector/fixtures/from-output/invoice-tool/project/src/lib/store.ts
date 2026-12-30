import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DATA, KEEP_DAYS } from "../config.ts";
import type { Entry } from "../types.ts";

const FILES = join(DATA, "files");
const ENTRIES = join(DATA, "entries.json");

export const entries: Entry[] = existsSync(ENTRIES) ? JSON.parse(readFileSync(ENTRIES, "utf8")) : [];

export function save(): void {
  mkdirSync(DATA, { recursive: true });
  writeFileSync(ENTRIES, JSON.stringify(entries, null, 1));
}

export function keepFile(id: string, bytes: Buffer): void {
  mkdirSync(FILES, { recursive: true });
  writeFileSync(join(FILES, id), bytes);
}

export const fileOf = (id: string): Buffer | null => (existsSync(join(FILES, id)) ? readFileSync(join(FILES, id)) : null);

/** Runs when the server starts and once a day after. */
export function tidy(now = Date.now()): void {
  if (!existsSync(FILES)) return;
  for (const name of readdirSync(FILES)) {
    if (now - statSync(join(FILES, name)).mtimeMs > KEEP_DAYS * 86_400_000) rmSync(join(FILES, name));
  }
}
