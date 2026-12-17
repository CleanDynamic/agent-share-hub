// CM-11: dropping openbuild_posts.still_open, read as text. Written, not applied.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const file = readdirSync("supabase/migrations").find((name) => name.endsWith("_cm11_still_open.sql"));
const code = (file ? readFileSync(`supabase/migrations/${file}`, "utf8") : "").replace(/--[^\n]*/g, "");

describe("the CM-11 migration", () => {
  it("exists, and runs after CM-10's", () => {
    expect(file).toBeTruthy();
    const cm10 = readdirSync("supabase/migrations").find((name) => name.endsWith("_cm10_spaces.sql"));
    expect(String(file) > String(cm10)).toBe(true);
  });

  it("refuses to run before CM-03's kind and CS-10's answered_at", () => {
    expect(code).toMatch(/column_name = 'kind'\) THEN\s*RAISE EXCEPTION 'CM-11: openbuild_posts\.kind is missing/);
    expect(code).toMatch(/column_name = 'answered_at'\) THEN\s*RAISE EXCEPTION/);
  });

  it("gives any post still without a kind its kind from still_open first", () => {
    expect(code).toMatch(/SET kind = CASE WHEN still_open THEN 'ask_for_help' ELSE 'discuss' END\s*WHERE parent_id IS NULL AND kind IS NULL/);
    expect(code.indexOf("SET kind = CASE")).toBeLessThan(code.indexOf("DROP COLUMN"));
  });

  it("patches every function that names the column, and refuses if one is left", () => {
    for (const name of ["posts_guard_update", "create_post", "delete_account_rows", "get_build_feed"]) expect(code).toContain(`_fn.name = '${name}'`);
    expect(code).toMatch(/IF _new = _def THEN\s*RAISE EXCEPTION/);
    expect(code).toMatch(/p\.prosrc ~ '\\mstill_open\\M'[\s\S]*RAISE EXCEPTION 'CM-11: these still name still_open/);
    expect(code.indexOf("these still name still_open")).toBeLessThan(code.indexOf("DROP COLUMN"));
  });

  it("counts a build's open requests by kind, not answered", () => {
    const count = code.slice(code.indexOf("FUNCTION public.still_open_topic_count("), code.indexOf("$$;", code.indexOf("FUNCTION public.still_open_topic_count(")));
    expect(count).toMatch(/p\.kind IN \('ask_for_help', 'request_a_build', 'ask_for_feedback'\)/);
    expect(count).toMatch(/p\.answered_at IS NULL/);
    expect(count).not.toMatch(/still_open\b(?!_topic)/);
  });

  it("drops the index and the column, without CASCADE", () => {
    expect(code).toMatch(/DROP INDEX IF EXISTS public\.idx_posts_still_open_root;/);
    expect(code).toMatch(/ALTER TABLE public\.openbuild_posts DROP COLUMN IF EXISTS still_open;/);
    expect(code).not.toMatch(/CASCADE/);
  });
});
