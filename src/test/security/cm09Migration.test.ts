// CM-09: following a post and who hears what, read as text. Written, not applied.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const file = readdirSync("supabase/migrations").find((name) => name.endsWith("_cm09_follow.sql"));
const code = (file ? readFileSync(`supabase/migrations/${file}`, "utf8") : "").replace(/--[^\n]*/g, "");
const fn = (name: string) => code.slice(code.indexOf(`FUNCTION public.${name}(`), code.indexOf("$$;", code.indexOf(`FUNCTION public.${name}(`)));

describe("the CM-09 migration", () => {
  it("exists", () => expect(file).toBeTruthy());

  it("keeps one row per person and post, with three levels, Suggestions for my work and why", () => {
    expect(code).toMatch(/CREATE TABLE IF NOT EXISTS public\.post_follows/);
    expect(code).toMatch(/PRIMARY KEY \(user_id, post_id\)/);
    expect(code).toMatch(/level IN \('all', 'direct', 'muted'\)/);
    expect(code).toMatch(/reason IN \('started', 'replied', 'followed', 'mentioned'\)/);
    expect(code).toMatch(/suggestions\s+boolean\s+NOT NULL DEFAULT true/);
  });

  it("lets each person read and change only their own rows", () => {
    expect(code).toMatch(/post_follows ENABLE ROW LEVEL SECURITY/);
    for (const verb of ["SELECT", "INSERT", "UPDATE", "DELETE"]) expect(code).toMatch(new RegExp(`FOR ${verb} TO authenticated[^;]*user_id = \\(select auth\\.uid\\(\\)\\)`));
    expect(code).not.toMatch(/post_follows[^;]*TO anon/);
  });

  it("starts the right level: starting hears all, replying hears what is said to you, and never overwrites a choice", () => {
    const on = fn("post_follow_on_post");
    expect(on).toMatch(/'all', 'started'/);
    expect(on).toMatch(/'direct', 'replied'/);
    expect(on).toMatch(/ON CONFLICT[^;]*DO NOTHING/);
  });

  it("tells nobody who is muted, and nobody twice", () => {
    expect(fn("rc_notify_post_reply")).toContain("muted");
    expect(fn("rc_notify_post_reply")).toContain("_told");
    expect(fn("rc_notify_post_mention")).toContain("muted");
    expect(fn("rc_notify_post_answered")).toContain("muted");
  });

  it("tells a builder of a suggestion unless they turned it off, and its author when it is used", () => {
    expect(fn("rc_notify_post_suggestion")).toMatch(/'post_suggestion'/);
    expect(fn("rc_notify_post_suggestion")).toMatch(/suggestions/);
    expect(fn("rc_notify_post_suggestion_used")).toMatch(/'post_suggestion_used'/);
    expect(fn("rc_notify_post_answered")).toMatch(/'post_answered'/);
  });

  it("likes tell nobody", () => {
    expect(code).toMatch(/DROP TRIGGER IF EXISTS trg_rc_notify_post_like ON public\.post_likes/);
    expect(code).not.toMatch(/CREATE TRIGGER trg_rc_notify_post_like/);
  });

  it("files the new kinds under replies, and nobody calls the trigger functions directly", () => {
    const pref = fn("notification_pref_key");
    for (const kind of ["post_suggestion", "post_suggestion_used", "post_answered"]) expect(pref).toContain(`'${kind}'`);
    for (const name of ["rc_notify_post_suggestion", "rc_notify_post_suggestion_used", "rc_notify_post_answered", "post_follow_on_post", "post_follow_on_mention"]) {
      expect(code).toMatch(new RegExp(`REVOKE ALL ON FUNCTION public\\.${name}\\(\\) FROM PUBLIC, anon, authenticated`));
    }
  });

  it("sends new posts to realtime", () => {
    expect(code).toMatch(/ALTER PUBLICATION supabase_realtime ADD TABLE public\.openbuild_posts/);
  });
});
