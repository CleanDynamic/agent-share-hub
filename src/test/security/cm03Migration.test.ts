// CM-03: the migration that gives a root post a kind and a title, read as text. Written, not applied: Miles applies it.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { POST_KINDS, kindFromStillOpen } from "@/lib/openbuilds/kinds";

const file = readdirSync("supabase/migrations").find((name) => name.endsWith("_cm03_kind_title.sql"));
const code = (file ? readFileSync(`supabase/migrations/${file}`, "utf8") : "").replace(/--[^\n]*/g, "");
const at = (needle: RegExp) => code.search(needle);

describe("the CM-03 migration", () => {
  it("exists", () => expect(file).toBeTruthy());

  it("adds the two columns only if they are not there, and every kind the app knows is allowed", () => {
    expect(code).toMatch(/ADD COLUMN IF NOT EXISTS kind\s+text;/);
    expect(code).toMatch(/ADD COLUMN IF NOT EXISTS title text;/);
    const check = code.slice(at(/openbuild_posts_kind_check\s*\n\s*CHECK/), at(/openbuild_posts_title_check\s*\n\s*CHECK/));
    for (const kind of POST_KINDS) expect(check).toContain(`'${kind}'`);
    expect(code).toMatch(/char_length\(title\) <= 140/);
    expect(code).toMatch(/parent_id IS NULL OR \(kind IS NULL AND title IS NULL\)/);
  });

  it("counts a title as words before it moves any words into one", () => {
    expect(at(/btrim\(coalesce\(NEW\.title, ''\)\) = ''/)).toBeGreaterThan(-1);
    expect(at(/btrim\(coalesce\(NEW\.title, ''\)\) = ''/)).toBeLessThan(at(/UPDATE public\.openbuild_posts p\s+SET title/));
  });

  it("patches the guard and the feed from their live text, counted, and stops with a message when it is not what it expects", () => {
    // A separate check goes in before the existing one, which is left as it is: CM-01 can be applied before or after this file.
    expect(code).toMatch(/IF \(NEW\.title, NEW\.kind\) IS DISTINCT FROM \(OLD\.title, OLD\.kind\) AND _uid <> OLD\.author_id THEN/);
    expect(code).toContain("_old := $o$  IF (NEW.body, NEW.tags, NEW.about_build_id, NEW.about_node_id,$o$;");
    expect(code).not.toMatch(/NEW\.reward_gbp|NEW\.closes_at/);
    expect(code).toContain("left(pr.body, 1000) AS post_body,");
    expect(code).toMatch(/pr\.title \|\| E'\\n' \|\| pr\.body/);
    expect(code.match(/RAISE EXCEPTION 'CM-03:/g)?.length).toBeGreaterThanOrEqual(4);
    expect(code).not.toMatch(/CASCADE/i);
  });

  it("writes kind and title in create_post, and keeps the grants", () => {
    const fn = code.slice(at(/CREATE OR REPLACE FUNCTION public\.create_post/), at(/GRANT EXECUTE ON FUNCTION public\.create_post/));
    expect(fn).toMatch(/INSERT INTO public\.openbuild_posts \(author_id, parent_id, body, title, kind,/);
    expect(fn).toContain("nullif(p ->> 'kind', '')");
    expect(fn).toMatch(/RETURNS uuid/);
    expect(fn).toMatch(/SECURITY INVOKER/);
    expect(code).toMatch(/GRANT EXECUTE ON FUNCTION public\.create_post\(jsonb\) TO authenticated, service_role;/);
  });

  it("backfills the title from the first line, then the kind from still_open, on root posts only", () => {
    const back = code.slice(at(/WITH t AS/));
    expect(back).toMatch(/parent_id IS NULL AND title IS NULL/);
    expect(back).toMatch(/parent_id IS NULL AND kind IS NULL/);
    // The mapping the app mirrors (`kindFromStillOpen`): open is Ask for help, anything else Discuss.
    expect(back).toMatch(/CASE WHEN still_open THEN 'ask_for_help' ELSE 'discuss' END/);
    expect(kindFromStillOpen(true)).toBe("ask_for_help");
    expect(kindFromStillOpen(false)).toBe("discuss");
  });
});
