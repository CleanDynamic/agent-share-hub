// RT-11 Part 3: the names many makers typed, read as text. Written, not applied.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const names = readdirSync("supabase/migrations");
const file = names.find((name) => name.endsWith("_rt11_custom_entry_names.sql"));
const code = (file ? readFileSync(`supabase/migrations/${file}`, "utf8") : "").replace(/--[^\n]*/g, "");

describe("the RT-11 migration", () => {
  it("runs after the table it reads, and refuses to run without it", () => {
    expect(String(file) > String(names.find((name) => name.endsWith("_rt03_custom_entries.sql")))).toBe(true);
    expect(code).toMatch(/to_regclass\('public\.custom_entries'\) IS NULL THEN\s*RAISE EXCEPTION/);
  });

  it("answers admins alone, by the existing check, and signed-out readers not at all", () => {
    expect(code).toMatch(/WHERE public\.is_admin\(\(SELECT auth\.uid\(\)\)\)/);
    expect(code).toMatch(/REVOKE ALL ON public\.custom_entry_names FROM PUBLIC, anon, authenticated;\s*GRANT SELECT ON public\.custom_entry_names TO authenticated;/);
  });

  it("counts makers once each, from three up, and gives out no maker and no fields", () => {
    expect(code).toMatch(/count\(DISTINCT user_id\)/);
    expect(code).toMatch(/HAVING sum\(spelt\.makers\) >= 3/);
    expect(code.slice(code.indexOf("SELECT\n"), code.indexOf("FROM ("))).not.toMatch(/user_id|fields/);
  });
});
