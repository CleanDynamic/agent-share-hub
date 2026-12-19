/* CL-03 Part 1: the generated register is exactly what the script writes from the CSVs. */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { GENERATED_PATH, parseCsv, readSources, renderRegister } from "../../../scripts/classify/build-register";

import { BRIDGE_ROWS, MIGRATION_ROWS, REGISTER_ROWS } from "./data/register.generated";

const REFERENCE = resolve(__dirname, "../../../design/reference/classification/register");

describe("the generated register", () => {
  it("is what the script writes from the CSVs", () => {
    expect(readFileSync(GENERATED_PATH, "utf8")).toBe(renderRegister(readSources()));
  });

  it("copies the reference CSVs as they are", () => {
    for (const name of ["register", "migration", "bridges"]) {
      expect(readFileSync(resolve(__dirname, `data/${name}.csv`), "utf8"), name).toBe(readFileSync(resolve(REFERENCE, `${name}.csv`), "utf8"));
    }
  });

  it("holds every row but the left out one, with the reference README's counts", () => {
    expect(parseCsv(readSources().register)).toHaveLength(1378);
    expect(REGISTER_ROWS).toHaveLength(1377);
    const by = (key: "shown" | "change") => REGISTER_ROWS.reduce<Record<string, number>>((out, row) => ({ ...out, [row[key]]: (out[row[key]] ?? 0) + 1 }), {});
    expect(by("shown")).toEqual({ first: 288, more: 579, specialist: 484, detail: 23, legacy: 3 });
    expect(by("change")).toEqual({ kept: 376, renamed: 107, regrouped: 139, moved: 5, split: 8, added: 742 });
    expect(REGISTER_ROWS.some((row) => (row.shown as string) === "left out" || row.label === "Reproduction package")).toBe(false);
    expect(MIGRATION_ROWS).toHaveLength(703);
    expect(BRIDGE_ROWS).toHaveLength(20);
  });

  it("gives every row an id, unique in its list, and only the values on screen an assignment", () => {
    const keys = REGISTER_ROWS.map((row) => `${row.list}:${row.id}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const row of REGISTER_ROWS) {
      expect(row.id, row.label).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*$/);
      if (row.shown !== "legacy" && !(row.list === "stack" && row.parent === null)) expect(["builder", "both"], `${row.list}:${row.id}`).toContain(row.assigned);
    }
  });

  it("reads a quoted field with a comma and a doubled quote", () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi"""\r\n')).toEqual([{ a: "x, y", b: 'say "hi"' }]);
  });
});
