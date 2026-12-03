// CS-09b: the migration, read as text. It is written, not applied: Miles applies it.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const file = readdirSync("supabase/migrations").find((name) => name.endsWith("_cs09b_rebuilds_stored.sql"));
const sql = file ? readFileSync(`supabase/migrations/${file}`, "utf8") : "";
const code = sql.replace(/--[^\n]*/g, "");

describe("the CS-09b migration", () => {
  it("exists, and sorts after CS-07's", () => {
    expect(file).toBeTruthy();
    expect((file ?? "") > "20261203120000_cs07_comment_work.sql").toBe(true);
  });

  it("adds the three builds columns with the defaults and the link that goes null with the comment", () => {
    expect(code).toMatch(/ADD COLUMN IF NOT EXISTS rebuild_first_change jsonb\s+NULL/);
    expect(code).toMatch(/ADD COLUMN IF NOT EXISTS rebuild_light\s+boolean NOT NULL DEFAULT false/);
    expect(code).toMatch(/ADD COLUMN IF NOT EXISTS answers_comment_id\s+uuid\s+NULL REFERENCES public\.build_comments\(id\) ON DELETE SET NULL/);
  });

  it("keeps the first change to one of four kinds and a small size, and a light rebuild to a build with a parent", () => {
    expect(code).toMatch(/'changed', 'added', 'removed', 'moved'/);
    expect(code).toMatch(/pg_column_size\(rebuild_first_change\) <= 4096/);
    expect(code).toMatch(/NOT rebuild_light OR parent_build_id IS NOT NULL/);
  });

  it("adds the rebuild kind of comment, its column, and one reply per rebuild under a comment", () => {
    expect(code).toMatch(/ADD COLUMN IF NOT EXISTS rebuild_build_id uuid NULL REFERENCES public\.builds\(id\) ON DELETE SET NULL/);
    expect(code).toMatch(/work_kind IN \('quote', 'suggestion', 'output', 'rebuild'\)/);
    expect(code).toMatch(/CREATE UNIQUE INDEX IF NOT EXISTS uq_build_comments_rebuild_reply\s+ON public\.build_comments \(parent_id, author_id, rebuild_build_id\)\s+WHERE rebuild_build_id IS NOT NULL/);
  });

  it("patches the feed from its live text, once, and stops with nothing changed when the text is not as expected", () => {
    expect(code).toMatch(/pg_get_functiondef/);
    expect(code).toMatch(/AND NOT b\.rebuild_light/);
    expect(code).toMatch(/position\('NOT b\.rebuild_light' in _def\) > 0/);
    expect(code).toMatch(/_n <> 1/);
    expect(code).toMatch(/RAISE EXCEPTION 'CS-09b: get_build_feed no longer has the text patch/);
  });

  it("backfills nothing and applies itself to no row", () => {
    expect(code).not.toMatch(/UPDATE\s+public\.builds/i);
    expect(code).not.toMatch(/UPDATE\s+public\.build_comments/i);
    expect(code).not.toMatch(/DELETE\s+FROM/i);
  });
});
