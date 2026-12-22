// RT-11 follow-up: search finds a build by its custom names, read as text. Written, not applied. What it does in Postgres is
// proved by supabase/tests/rt11-custom-name-search.sql.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { normalisedName } from "@/lib/build/customEntry";

const names = readdirSync("supabase/migrations");
const file = names.find((name) => name.endsWith("_rt11b_custom_name_search.sql"));
const code = (file ? readFileSync(`supabase/migrations/${file}`, "utf8") : "").replace(/--[^\n]*/g, "");

describe("the RT-11 custom name search migration", () => {
  it("runs after the table it reads, and refuses to run without it", () => {
    expect(String(file) > String(names.find((name) => name.endsWith("_rt11_custom_entry_names.sql")))).toBe(true);
    expect(code).toMatch(/to_regclass\('public\.custom_entries'\) IS NULL THEN\s*RAISE EXCEPTION/);
  });

  it("holds names of posted builds only, never a link, and lets no reader write", () => {
    expect(code).toMatch(/status IN \('published', 'gallery'\)\) THEN\s*DELETE FROM public\.build_custom_names/);
    expect(code).not.toMatch(/'link'|\.link/);
    expect(code).toMatch(/REVOKE ALL ON public\.build_custom_names FROM PUBLIC, anon, authenticated;\s*GRANT SELECT ON/);
    expect(code).toMatch(/REVOKE ALL ON FUNCTION public\.refresh_build_custom_names\(uuid\) FROM PUBLIC, anon, authenticated/);
  });

  it("compares any two spellings the admin list counts together as one", () => {
    const set = /regexp_replace\(coalesce\(_name, ''\), '(\[[^']+\]\+)'/.exec(code)?.[1] ?? "";
    const key = (name: string) => name.replace(new RegExp(set, "g"), "").toLowerCase();
    for (const [one, other] of [["Night Ledger", "night_ledger"], ["Tallow (7B) v1.5", "tallow (7b)-v15"], ["100% Local", "100%local"]]) {
      expect(normalisedName(one)).toBe(normalisedName(other));
      expect(key(one)).toBe(key(other));
      expect(key(one)).toMatch(/^[a-z0-9]+$/);
    }
  });
});
