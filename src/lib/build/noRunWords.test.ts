// SW-07a Part 2: every exported `*_COPY` object, its strings and what its functions say for sample arguments, holds no "run",
// "runs" or "running" for what an agent, tool, session or step does. The exceptions are exact strings (`RUN_EXCEPTIONS`).
// The rendered build page, composer and windows of `?build=grouped` are scanned in e2e/sw/no-run-words.spec.ts.

import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { runWordsIn } from "./noRunWords";

const modules = import.meta.glob(["/src/**/*.{ts,tsx}", "!/src/**/*.test.{ts,tsx}", "!/src/dev/**", "!/src/**/__audit__/**"]);
const COPY = /export const ([A-Z][A-Z0-9_]*_COPY)\b/g;

/** Every file that exports a `*_COPY` object, with the names it exports. */
const withCopy = Object.keys(modules)
  .map((path) => ({ path, names: [...readFileSync(`.${path}`, "utf8").matchAll(COPY)].map((match) => match[1]) }))
  .filter((entry) => entry.names.length > 0);

/** Sample arguments a copy function is called with: counts, names, lists. */
const SAMPLES: unknown[][] = [[], [1], [2], ["Name"], ["Name", 2], [2, "Name"], [["Alpha", "Beta"]], [1, 2], [2, 3, 4]];

function stringsOf(value: unknown, seen = new Set<unknown>(), depth = 0): string[] {
  if (depth > 6 || value === null || value === undefined) return [];
  if (typeof value === "string") return [value];
  if (typeof value === "function") {
    return SAMPLES.flatMap((args) => {
      try {
        const said = (value as (...a: unknown[]) => unknown)(...args);
        return typeof said === "string" ? [said] : [];
      } catch {
        return [];
      }
    });
  }
  if (typeof value !== "object" || seen.has(value)) return [];
  seen.add(value);
  return Object.values(value as Record<string, unknown>).flatMap((entry) => stringsOf(entry, seen, depth + 1));
}

describe("no run on screen: every *_COPY object", () => {
  it("finds the copy objects", () => {
    expect(withCopy.length).toBeGreaterThan(100);
  });

  it("says no run, runs or running, the exceptions aside", { timeout: 300_000 }, async () => {
    const found: string[] = [];
    for (const { path, names } of withCopy) {
      const loaded = (await modules[path]()) as Record<string, unknown>;
      for (const name of names) for (const said of stringsOf(loaded[name])) for (const hit of runWordsIn(said)) found.push(`${path} ${name}: ${hit}`);
    }
    expect([...new Set(found)]).toEqual([]);
  });

  it("the exceptions are exact strings: a new run beside one still fails", () => {
    expect(runWordsIn("Run it on a schedule: Mondays.")).toEqual([]);
    expect(runWordsIn("Run three at the same time.")).toEqual([]);
    expect(runWordsIn("Run it on a schedule. It runs by itself.")).toHaveLength(1);
    expect(runWordsIn("Runs when the order arrives")).toHaveLength(1);
  });
});
