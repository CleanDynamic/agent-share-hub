// CS-07: the migration, read as text. It is written, not applied; supabase/tests/cs07-comment-work.sql proves it on a scratch database.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("supabase/migrations/20261203120000_cs07_comment_work.sql", "utf8");
const code = sql.replace(/--[^\n]*/g, "");

describe("the CS-07 migration", () => {
  it("adds the work columns and one rule per kind", () => {
    for (const column of ["work_kind", "session_key", "part_key", "snapshot", "media_path", "media_kind", "used_at", "used_by", "deleted_at"]) expect(code).toMatch(new RegExp(`ADD COLUMN IF NOT EXISTS ${column}\\b`));
    for (const rule of ["quote_columns", "suggestion_columns", "output_columns", "plain_columns", "snapshot_size", "used_only_suggestion"]) expect(code).toContain(rule);
  });
  it("deletes through a function that only the author or an admin can call and that keeps replies", () => {
    expect(code).toMatch(/FUNCTION public\.delete_build_comment/);
    expect(code).toMatch(/SECURITY DEFINER/);
    expect(code).toMatch(/42501/);
    expect(code).toMatch(/'kept'/);
    expect(code).toMatch(/GRANT EXECUTE ON FUNCTION public\.delete_build_comment\(uuid\) TO authenticated/);
  });
});
