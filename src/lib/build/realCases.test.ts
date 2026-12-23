import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { REAL_CASES, type RealCase } from "./realCases";

const RESEARCH = path.resolve(__dirname, "../../../design/reference/routes/research");
const lines = (table: string): string[] => readFileSync(path.join(RESEARCH, table), "utf8").split("\n");

describe("RT-00 real cases", () => {
  it("has at least the twenty the series names, each once", () => {
    expect(REAL_CASES.length).toBeGreaterThanOrEqual(20);
    expect(new Set(REAL_CASES.map((each) => each.id)).size).toBe(REAL_CASES.length);
  });

  it("every case has a source: its research row holds the link, or it is the series README", () => {
    for (const each of REAL_CASES) {
      if (each.source.table === "README") {
        expect(readFileSync(path.resolve(__dirname, "../../..", each.source.path), "utf8")).toContain("Seedance reached through Krea");
        continue;
      }
      const row = lines(each.source.table)[each.source.row - 1];
      expect(row, `${each.id}: ${each.source.table} row ${each.source.row}`).toBeTruthy();
      expect(row, each.id).toContain(each.source.url);
    }
  });

  // RT-11: `RealCase` asks for a source, but a cast or a plain object gets past the type.
  it("fails when a case is added without its source", () => {
    const sourceless = (cases: readonly { id: string; source?: Partial<RealCase["source"]> & { row?: number; url?: string } }[]) =>
      cases.filter(({ source }) => !(source?.table === "README" ? source.path : source?.table && source.row && source.url?.startsWith("https://"))).map((each) => each.id);
    expect(sourceless(REAL_CASES)).toEqual([]);
    expect(sourceless([...REAL_CASES, { id: "no-source" }, { id: "no-link", source: { table: "combinations.csv", row: 4 } }])).toEqual(["no-source", "no-link"]);
  });

  it("every case names a product and its jobs, numbered 1 to 9", () => {
    for (const each of REAL_CASES) {
      expect(each.products.length, each.id).toBeGreaterThan(0);
      expect(each.jobs.length, each.id).toBeGreaterThan(0);
      for (const job of each.jobs) expect(job >= 1 && job <= 9, each.id).toBe(true);
    }
  });
});
