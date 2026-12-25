// RP-02: the five migrations, read as text. Written, not applied: Miles applies them. What they do is in supabase/tests/rp02-*.sql, which
// need a local database; this holds the promises a later edit could break without one.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const DIR = "supabase/migrations";
const NAMES = ["reposts", "posts", "attachments", "comment_work", "feed"] as const;
const files = NAMES.map((name) => readdirSync(DIR).find((file) => file.endsWith(`_rp02_${name}.sql`)) ?? "");
const raw = files.map((file) => (file ? readFileSync(`${DIR}/${file}`, "utf8") : ""));
const code = raw.map((text) => text.replace(/--[^\n]*/g, ""));
const all = code.join("\n");
/** One function's text, from its CREATE to the end of its body. */
const body = (name: string): string => {
  const start = all.search(new RegExp(`CREATE (OR REPLACE )?FUNCTION public\\.${name}\\(`));
  return start < 0 ? "" : all.slice(start, all.indexOf("$$;", start));
};

describe("the RP-02 migrations", () => {
  it("are five, in the order they are applied", () => {
    expect(files.every(Boolean)).toBe(true);
    expect([...files].sort()).toEqual(files);
  });

  it("say they are not applied, and how to check them once they are", () => {
    for (const [i, text] of raw.entries()) {
      expect(text, files[i]).toContain("WRITTEN, NOT APPLIED");
      expect(text, files[i]).toContain("EXPLAIN (ANALYZE, BUFFERS)");
    }
  });

  it("manage no transaction, and remove no table or column", () => {
    expect(all).not.toMatch(/^\s*(BEGIN|COMMIT)\s*;/im);
    expect(all).not.toMatch(/DROP (TABLE|COLUMN)/i);
    expect(all).not.toMatch(/\breblog/i);
  });

  it("give every definer function a search_path, and take PUBLIC off every function they make", () => {
    for (const [, name] of all.matchAll(/CREATE (?:OR REPLACE )?FUNCTION public\.(\w+)\(/g)) {
      const text = body(name);
      if (text.includes("SECURITY DEFINER")) expect(text, name).toMatch(/SET search_path/);
    }
    for (const name of ["toggle_repost", "create_repost", "add_to_thread", "delete_own_post", "remove_my_work", "add_build_comment"]) {
      expect(body(name), name).toContain("PERFORM public.refuse_connector()");
      expect(all, name).toMatch(new RegExp(`REVOKE ALL ON FUNCTION public\\.${name}\\([^)]*\\) FROM PUBLIC, anon`));
    }
  });

  it("let nobody write reposts but toggle_repost", () => {
    expect(code[0]).toContain("GRANT SELECT ON public.reposts TO anon, authenticated;");
    expect(code[0]).not.toMatch(/GRANT [^;]*(INSERT|UPDATE|DELETE)[^;]*ON public\.reposts TO [^;]*authenticated/);
  });

  it("keep a step's copy out of the browser's hands", () => {
    for (const name of ["step_copy_source", "keep_step_copy"]) {
      expect(all).toMatch(new RegExp(`REVOKE ALL ON FUNCTION public\\.${name}\\([^)]*\\) FROM PUBLIC, anon, authenticated`));
      expect(all).toMatch(new RegExp(`GRANT EXECUTE ON FUNCTION public\\.${name}\\([^)]*\\) TO service_role;`));
    }
    const check = body("check_post_attachment");
    const original = check.slice(check.indexOf("IF NEW.role = 'original' THEN"));
    expect(original.indexOf("NEW.snapshot := NULL")).toBeLessThan(original.indexOf("FROM public.step_copies"));
    expect(check).toContain("ERRCODE = 'BGCPY'");
  });

  it("hide a step in its reposts for a site admin only, and never touch a build", () => {
    expect(code[0]).toContain("ALTER TABLE public.site_hidden_steps ENABLE ROW LEVEL SECURITY;");
    expect(code[0]).toContain("REVOKE ALL ON public.site_hidden_steps FROM anon, authenticated;");
    expect(all).not.toMatch(/CREATE POLICY[^;]*ON public\.site_hidden_steps/);
    expect(body("repost_target_problem")).toContain("FROM public.site_hidden_steps h WHERE h.node_id = _node");
    const reach = body("work_hidden_together");
    expect(reach).toMatch(/_site OR NOT EXISTS \([^;]*root\.is_repost\)/);
    expect(reach).toMatch(/a\.node_id = piece\.node_id AND a\.build_id = piece\.build_id\s+WHERE _site AND a\.role = 'original'/);
    for (const name of ["hide_work", "unhide_work", "work_appearances"]) {
      const text = body(name);
      expect(text, name).toContain("public.work_hidden_together(_post, _position, _site)");
      expect(text, name).toMatch(/_site\s+boolean := public\.is_admin\(/);
      expect(text, name).not.toMatch(/public\.(builds|build_nodes)\b/);
      expect(all, name).toMatch(new RegExp(`REVOKE ALL ON FUNCTION public\\.${name}\\([^)]*\\) FROM PUBLIC, anon`));
    }
    for (const name of ["hide_work", "unhide_work"]) expect(body(name), name).toContain("PERFORM public.refuse_connector()");
    expect(body("unhide_work")).toContain("IF _piece.site_hidden AND NOT _site THEN");
    expect(code[2]).toContain("num_nonnulls(ref_post_id, removed, seen_steps, site_hidden) = 0");
  });

  it("don't count what is reposted as used", () => {
    expect(body("saved_items_used_in")).toContain("AND a.role IS DISTINCT FROM 'original'");
  });

  it("mean a reply only by a child with no thread_position, everywhere the feed and the counts do", () => {
    for (const name of ["sync_reply_count", "rc_notify_post_reply", "rc_notify_post_mention", "rc_notify_post_like", "post_follow_on_post", "get_profile_side", "profile_pins_guard", "get_build_feed", "get_profile_feed"]) {
      expect(body(name), name).toContain("thread_position");
    }
    const feed = body("get_build_feed");
    expect(feed.match(/[rx]\.parent_id IS NOT NULL\n\s+AND [rx]\.thread_position IS NULL/g)).toHaveLength(feed.match(/[rx]\.parent_id IS NOT NULL/g)!.length);
  });

  it("add the feed's columns at the end, and give its grants back", () => {
    expect(code[4]).toMatch(/DROP FUNCTION IF EXISTS public\.get_build_feed/);
    expect(body("get_build_feed")).toMatch(/reply_new_count integer, repost_target_kind text, [^)]*reposter_count integer\)/);
    expect(code[4]).toMatch(/GRANT EXECUTE ON FUNCTION public\.get_build_feed\(timestamptz, integer, boolean\) TO anon, authenticated, service_role/);
  });
});
