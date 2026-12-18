// FX-01. Two edge functions from the earlier content design were removed: the
// compatibility status job (a "does it still work" status the site does not
// claim) and the version update notifier. Nothing under src/ or supabase/ may
// name them again. Old migrations are history and are not read; neither is design/,
// which lives outside both folders.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Built from pieces, so this file does not name them itself.
const REMOVED_FUNCTIONS = [["check", "compatibility", "status"], ["notify", "version", "update"]].map((p) => p.join("-"));

const ROOTS = ["src", "supabase"];
const SKIP = new Set(["supabase/migrations", "node_modules"]);

function files(dir: string): string[] {
  if (SKIP.has(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" ? [] : files(path);
    return [path];
  });
}

function namesRemovedFunction(text: string): string | null {
  return REMOVED_FUNCTIONS.find((name) => text.includes(name)) ?? null;
}

describe("FX-01: nothing names the removed functions", () => {
  it("finds the names when they are there", () => {
    expect(namesRemovedFunction(`invoke("${REMOVED_FUNCTIONS[1]}")`)).toBe(REMOVED_FUNCTIONS[1]);
    expect(namesRemovedFunction("[functions.public-api]")).toBeNull();
  });

  it("finds no file under src/ or supabase/ that names either", () => {
    const hits = ROOTS.flatMap(files)
      .map((path) => ({ path, name: namesRemovedFunction(readFileSync(path, "utf8")) }))
      .filter((h) => h.name !== null);
    expect(hits).toEqual([]);
  });
});
