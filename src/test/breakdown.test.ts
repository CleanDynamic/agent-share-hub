import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as limits from "../../supabase/functions/_shared/breakdown/limits";
import * as types from "../../supabase/functions/_shared/breakdown/types";
import { openItems } from "../../supabase/functions/_shared/breakdown/open";

const answer = vi.hoisted(() => ({ next: { error: null as unknown }, asked: 0 }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: () => ({ limit: () => (answer.asked++, Promise.resolve(answer.next)) }) }) },
}));
import { breakdownLive, forgetBreakdownLive } from "@/lib/breakdown/storage";

const sql = readFileSync("supabase/migrations/20270116120000_re02_breakdowns.sql", "utf8");

describe("RE-02: the migration and the constants say the same", () => {
  it.each([
    ["MAX_BREAKDOWN_UNITS", /_n_units >= (\d+) .*MAX_BREAKDOWN_UNITS/],
    ["MAX_BREAKDOWN_DETAILS", /_n_det >= (\d+) .*MAX_BREAKDOWN_DETAILS/],
    ["MAX_BREAKDOWN_QUESTIONS", /_n_q >= (\d+) .*MAX_BREAKDOWN_QUESTIONS/],
    ["MAX_OPEN_BREAKDOWNS", /_open >= (\d+) .*MAX_OPEN_BREAKDOWNS/],
    ["BREAKDOWN_TTL_DAYS", /interval '(\d+) days';\s+-- BREAKDOWN_TTL_DAYS/],
    ["PASS_LENT_MINUTES", /interval '(\d+) minutes';\s+-- PASS_LENT_MINUTES/],
    ["MAX_FINDINGS_PER_CALL", /> (\d+) THEN\s+-- MAX_FINDINGS_PER_CALL/],
    ["MAX_DETAIL_CHARS", /text {10}TEXT {7}NOT NULL CHECK \(char_length\(text\) BETWEEN 1 AND (\d+)/],
    ["MAX_UNIT_NAME_CHARS", /char_length\(name\) BETWEEN 1 AND (\d+)/],
    ["MAX_AREA_CHARS", /char_length\(area\) BETWEEN 1 AND (\d+)/],
    ["MAX_ANSWER_CHARS", /char_length\(answer\) BETWEEN 1 AND (\d+)/],
    ["MAX_REASON_CHARS", /char_length\(home_why\) BETWEEN 1 AND (\d+)/],
    ["MAX_EXACT_VALUES", /cardinality\(exact\) <= (\d+)/],
    ["MAX_DETAIL_UNITS", /cardinality\(from_units\) <= (\d+)/],
  ] as const)("%s", (name, inSql) => {
    const found = [...sql.matchAll(new RegExp(inSql, "g"))].map((m) => Number(m[1]));
    expect(found.length, `${name} is in the migration`).toBeGreaterThan(0);
    for (const value of found) expect(value).toBe(limits[name]);
  });

  it("the lists of values", () => {
    for (const list of [types.SUBJECTS, types.OUTPUT_KINDS, types.UNIT_KINDS, types.UNIT_STATES, types.SET_ASIDE_REASONS, types.KNOWN, types.HOME_WAYS]) {
      const listed = list.map((v) => `'${v}'`).join(",");
      expect(sql.replace(/\s+/g, ""), listed).toContain(`(${listed})`);
    }
  });

  it("no policy calls auth.uid() bare", () => {
    expect(sql.match(/(?:USING|WITH CHECK) \([^)]*(?<!SELECT )auth\.uid\(\)/g)).toBeNull();
  });
});

describe("RE-02: the site reads the same rules", () => {
  it("works out what is open", () => {
    expect(openItems({ kind: "agent", units: [{ key: "u", area: "a", kind: "file", name: "n", state: "unread" }], details: [], questions: [], none: [] })[0]).toEqual({ kind: "unit_unread", key: "u" });
  });
});

describe("RE-02: before the migration is applied", () => {
  beforeEach(() => {
    forgetBreakdownLive();
    answer.asked = 0;
  });
  it("a missing table means not live, and is asked once", async () => {
    answer.next = { error: { code: "PGRST205" } };
    expect(await breakdownLive()).toBe(false);
    expect(await breakdownLive()).toBe(false);
    expect(answer.asked).toBe(1);
  });
  it("any other failure is asked again", async () => {
    answer.next = { error: { code: "500" } };
    expect(await breakdownLive()).toBe(false);
    answer.next = { error: null };
    expect(await breakdownLive()).toBe(true);
    expect(answer.asked).toBe(2);
  });
});
