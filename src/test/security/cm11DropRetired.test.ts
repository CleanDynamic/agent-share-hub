// CM-11: the optional file that removes what CM-01 and CM-11 retired, read as text. Written, not applied.
// The four files Lovable applies first must remove no column and no table, because the project refuses those changes.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const names = readdirSync("supabase/migrations");
const read = (name: string) => readFileSync(`supabase/migrations/${name}`, "utf8").replace(/--[^\n]*/g, "");
const file = names.find((name) => name.endsWith("_cm11_drop_retired.sql"));
const code = file ? read(file) : "";

describe("the CM-11 drop-retired migration", () => {
  it("exists, and runs after the other CM-11 files", () => {
    expect(file).toBeTruthy();
    for (const end of ["_cm11_still_open.sql", "_cm11_runner_standing.sql"]) {
      expect(String(file) > String(names.find((name) => name.endsWith(end)))).toBe(true);
    }
  });

  it("refuses while a function still names what it removes, before it removes anything", () => {
    expect(code).toMatch(/RAISE EXCEPTION 'CM-11: these still name a column or table this file removes/);
    expect(code.indexOf("RAISE EXCEPTION")).toBeLessThan(code.search(/DROP COLUMN/));
  });

  it("removes the retired columns and table, each only if present, with no CASCADE", () => {
    for (const drop of [
      /ALTER TABLE public\.openbuild_posts DROP COLUMN IF EXISTS still_open;/,
      /ALTER TABLE public\.openbuild_posts DROP COLUMN IF EXISTS reward_gbp;/,
      /ALTER TABLE public\.openbuild_posts DROP COLUMN IF EXISTS closes_at;/,
      /ALTER TABLE public\.spaces\s+DROP COLUMN IF EXISTS rewards_allowed;/,
      /DROP TABLE IF EXISTS public\.post_reactions;/,
      /DROP FUNCTION IF EXISTS public\.check_post_reaction\(\);/,
    ]) expect(code).toMatch(drop);
    expect(code).not.toMatch(/CASCADE/i);
  });

  it("leaves the four files applied first free of any removed column or table", () => {
    const four = names.filter((name) => /_(cm01_drop_rewards|cm10_spaces|cm11_still_open|cm11_runner_standing)\.sql$/.test(name));
    expect(four).toHaveLength(4);
    for (const name of four) expect(read(name), name).not.toMatch(/DROP\s+(COLUMN|TABLE)/i);
  });
});
