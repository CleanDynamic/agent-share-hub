// CN-09: what 20270109120000_cn09_attention.sql promises. It is written, not applied; these read its text.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("supabase/migrations/20270109120000_cn09_attention.sql", "utf8");
const code = sql.replace(/--[^\n]*/g, "");

describe("the CN-09 migration", () => {
  it("says it is not applied, and tells PostgREST when it is", () => {
    expect(sql).toContain("NOT APPLIED");
    expect(code).toContain("NOTIFY pgrst, 'reload schema'");
  });

  it("keeps the bell to its reader, and takes it only from a follower", () => {
    expect(code).toContain("ALTER TABLE public.follow_notices ENABLE ROW LEVEL SECURITY");
    expect(code).toMatch(/REVOKE ALL ON public\.follow_notices FROM PUBLIC, anon, authenticated/);
    expect(code.match(/CREATE POLICY[^;]*follow_notices[^;]*follower_id = \(select auth\.uid\(\)\)/g)).toHaveLength(3);
    expect(code).toMatch(/FOR INSERT[^;]*EXISTS \(SELECT 1 FROM public\.follows/);
    expect(code).not.toMatch(/GRANT[^;]*follow_notices[^;]*\banon\b/);
  });

  it("tells new builds only to the people who asked", () => {
    const visible = code.slice(code.indexOf("FUNCTION public.rc_notify_build_visible"), code.indexOf("REVOKE ALL ON FUNCTION public.rc_notify_build_visible"));
    expect(visible).toContain("FROM public.follow_notices n");
    expect(visible).toContain("'published'");
  });

  it("asks the levels before every comment, mention and used suggestion, and tells each person once", () => {
    const comment = code.slice(code.indexOf("FUNCTION public.rc_notify_comment"), code.indexOf("REVOKE ALL ON FUNCTION public.rc_notify_comment"));
    expect(comment.match(/cn_hears\(/g)).toHaveLength(4);
    expect(comment.match(/_told := _told \|\|/g)).toHaveLength(3);
    expect(comment).toContain("NOT (w.user_id = ANY (_told))");
    expect(code.slice(code.indexOf("FUNCTION public.rc_notify_suggestion_used"))).toContain("cn_hears(NEW.author_id, _thread, 'suggestion', true)");
  });

  it("keeps its functions to the database", () => {
    for (const name of ["cn_forget_follow_notice()", "cn_comment_thread(public.build_comments)", "cn_hears(uuid, text, text, boolean)", "cn_read_thread_notifications()", "cn_read_post_notifications()"]) {
      expect(code).toContain(`REVOKE ALL ON FUNCTION public.${name} FROM PUBLIC, anon, authenticated`);
    }
    // Every one that runs as its owner pins its search path.
    expect(code.match(/SECURITY DEFINER\s+SET search_path = public/g)?.length).toBe(code.match(/SECURITY DEFINER/g)?.length);
  });
});
