import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("supabase/migrations/20261203130000_cs08_use_suggestion.sql", "utf8");

describe("CS-08 migration (written, not applied)", () => {
  it("the builder alone marks one open suggestion used, through a function", () => {
    expect(sql).toMatch(/FUNCTION public\.use_build_suggestion\(_comment_id uuid\)/);
    expect(sql).toMatch(/SECURITY DEFINER/);
    expect(sql).toMatch(/SET search_path = public/);
    expect(sql).toMatch(/public\.build_maker\(_row\.build_id\) IS DISTINCT FROM _caller/);
    expect(sql).toMatch(/work_kind IS DISTINCT FROM 'suggestion' OR _row\.deleted_at IS NOT NULL/);
    expect(sql).toMatch(/\(select auth\.uid\(\)\)/);
  });
  it("is not callable by the public or by anonymous visitors", () => {
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.use_build_suggestion\(uuid\) FROM PUBLIC, anon/);
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION public\.use_build_suggestion\(uuid\) TO authenticated/);
  });
  it("only sets the two columns CS-07 added", () => {
    expect(sql).toMatch(/SET used_at = now\(\), used_by = _caller/);
    expect(sql).not.toMatch(/ADD COLUMN/i);
  });
});
