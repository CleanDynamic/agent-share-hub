/* CL-04 Part 4: the migration for values that moved under a new heading. */

import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { MIGRATION_PATH, renderMigration } from "../../../scripts/classify/build-cl04-migration";

import { computeFacets, emptyClassification } from "./facets";
import { movedAncestorKeys, movedRows } from "./movedFacets";

const sql = readFileSync(MIGRATION_PATH, "utf8");

/** The `VALUES` rows of the file, read back. */
const valuesOf = (text: string): [string, string][] => [...text.matchAll(/^\s+\('([^']+)', '([^']+)'\),?$/gm)].map((match) => [match[1], match[2]]);

describe("the CL-04 migration", () => {
  it("is what the script writes", () => {
    expect(sql).toBe(renderMigration());
  });

  it("has one row per new ancestor of every moved or regrouped value in migration.csv", () => {
    const rows = valuesOf(sql);
    expect(rows).toEqual(movedAncestorKeys());
    expect(rows.length).toBeGreaterThan(0);
    const moved = new Set(movedRows().map((row) => `${row.list}:${row.oldId}`));
    for (const [value] of rows) expect(moved.has(value), value).toBe(true);
  });

  it("adds what computeFacets writes for each moved value today, and nothing else", () => {
    const rows = valuesOf(sql);
    const byValue = new Map<string, string[]>();
    for (const [value, ancestor] of rows) byValue.set(value, [...(byValue.get(value) ?? []), ancestor]);
    for (const [value, ancestors] of byValue) {
      const [list, id] = [value.slice(0, value.indexOf(":")), value.slice(value.indexOf(":") + 1)];
      expect(list).toBe("stack");
      const facets = computeFacets({ ...emptyClassification(), declared: { ...emptyClassification().declared, stack: [{ id }] } });
      expect(facets.filter((key) => key !== value).sort(), value).toEqual([...ancestors].sort());
    }
  });

  it("removes nothing and leaves updated_at alone", () => {
    expect(sql).not.toMatch(/\bDELETE\b|array_remove|\bDROP\b/i);
    expect(sql).toMatch(/DISABLE TRIGGER trg_builds_updated_at/);
    expect(sql).toMatch(/ENABLE TRIGGER trg_builds_updated_at/);
  });
});
