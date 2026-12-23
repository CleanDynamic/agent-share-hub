// CN-12: what 20270111120000_cn12_no_dead_ends.sql promises. It is written, not applied; these read its text.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("supabase/migrations/20270111120000_cn12_no_dead_ends.sql", "utf8");
const code = sql.replace(/--[^\n]*/g, "");
const fn = (name: string) => code.slice(code.indexOf(`FUNCTION public.${name}`), code.indexOf(`REVOKE ALL ON FUNCTION public.${name}`));

describe("the CN-12 migration", () => {
  it("says it is not applied, and tells PostgREST when it is", () => {
    expect(sql).toContain("NOT APPLIED");
    expect(code).toContain("NOTIFY pgrst, 'reload schema'");
  });

  it("keeps two ids of a removed step, and nothing it said", () => {
    const table = code.slice(code.indexOf("CREATE TABLE IF NOT EXISTS public.removed_steps"), code.indexOf("COMMENT ON TABLE public.removed_steps"));
    expect(table).not.toMatch(/title|payload|note|jsonb|text\b/);
    expect(fn("cn_keep_removed_step")).toContain("b.status IN ('published', 'gallery')");
    expect(code).toMatch(/POLICY "Removed steps are read with their build"[^;]*EXISTS \(SELECT 1 FROM public\.builds b/);
  });

  it("asks the watch level before it says a step was edited, and keeps one unread row a step", () => {
    const edited = fn("cn_notify_step_edited");
    expect(edited).toContain("cn_hears(_comment.author_id, _thread, 'suggestion', true)");
    expect(edited.indexOf("UPDATE public.notifications")).toBeLessThan(edited.indexOf("rc_notify("));
    expect(code).toContain("WHEN 'step_edited'          THEN 'build_comment'");
  });

  it("credits only the caller's own composed draft, and never a build that is posted", () => {
    const credit = fn("credit_composed_rebuild");
    expect(credit).toContain("connector_blocked()");
    expect(credit).toContain("b.creator_id = _uid AND d.user_id = _uid");
    expect(credit).toContain("_draft.status <> 'draft'");
    expect(credit).not.toMatch(/SET[^;]*\bstatus\b\s*=/);
  });

  it("gives addresses to the server only, and only of those who turned the email on", () => {
    expect(code).toContain("REVOKE ALL ON FUNCTION public.claim_weekly_watched(integer) FROM PUBLIC, anon, authenticated");
    expect(fn("claim_weekly_watched")).toContain("-> 'weekly_watched' = 'true'::jsonb");
  });

  it("pins every definer's search path", () => {
    expect(code.match(/SECURITY DEFINER\s+SET search_path = (public|'')/g)?.length).toBe(code.match(/SECURITY DEFINER/g)?.length);
  });
});
