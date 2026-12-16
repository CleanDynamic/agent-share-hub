// CM-05: the migration that lets Answered say what helped, read as text. Written, not applied: Miles applies it.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const file = readdirSync("supabase/migrations").find((name) => name.endsWith("_cm05_answer_note.sql"));
const code = (file ? readFileSync(`supabase/migrations/${file}`, "utf8") : "").replace(/--[^\n]*/g, "");
const four = code.slice(code.indexOf("set_post_answered(_post_id uuid, _answered boolean, _note text, _reply_ids uuid[])"), code.indexOf("REVOKE ALL ON FUNCTION public.set_post_answered(uuid, boolean, text, uuid[])"));

describe("the CM-05 migration", () => {
  it("exists", () => expect(file).toBeTruthy());

  it("adds the note and the replies only if they are not there, on a root post that is answered", () => {
    expect(code).toMatch(/ADD COLUMN IF NOT EXISTS answer_note\s+text/);
    expect(code).toMatch(/ADD COLUMN IF NOT EXISTS answer_reply_ids uuid\[\]/);
    expect(code).toMatch(/char_length\(answer_note\) <= 1000/);
    expect(code).toMatch(/parent_id IS NULL AND answered_at IS NOT NULL/);
  });

  it("refuses a direct write of the two columns: only set_post_answered writes them", () => {
    expect(code).toMatch(/BEFORE UPDATE OF answer_note, answer_reply_ids ON public\.openbuild_posts/);
    expect(code).toContain("current_setting('openbuilds.answering', true)");
    expect(four).toContain("set_config('openbuilds.answering', 'on', true)");
  });

  it("keeps a history only the starter reads and nobody writes directly", () => {
    expect(code).toMatch(/CREATE TABLE IF NOT EXISTS public\.post_answer_history/);
    expect(code).toMatch(/post_answer_history ENABLE ROW LEVEL SECURITY/);
    expect(code).toMatch(/FOR SELECT TO authenticated\s+USING \(EXISTS \(SELECT 1 FROM public\.openbuild_posts p WHERE p\.id = post_answer_history\.post_id AND p\.author_id = \(select auth\.uid\(\)\)\)\)/);
    expect(code).toMatch(/REVOKE INSERT, UPDATE, DELETE ON public\.post_answer_history FROM authenticated/);
    expect(code).not.toMatch(/FOR (INSERT|UPDATE|DELETE|ALL)[^;]*post_answer_history/);
    // Undo inserts a row too: the history keeps every mark and every undo.
    expect(four).toMatch(/INSERT INTO public\.post_answer_history[\s\S]*VALUES \(_post_id, _answered, _words, _ids, _caller\)/);
  });

  it("lets only the starter mark, never on a reply or a Discuss post", () => {
    expect(four).toMatch(/_row\.author_id IS DISTINCT FROM _caller/);
    expect(four).toMatch(/_row\.parent_id IS NOT NULL/);
    expect(four).toMatch(/_row\.kind = 'discuss'/);
  });

  it("refuses a reply from another post, and keeps the chosen replies in the order given, each once", () => {
    expect(four).toMatch(/r\.id = chosen\.id AND r\.root_id = _post_id AND r\.parent_id IS NOT NULL AND r\.removed_at IS NULL/);
    expect(four).toMatch(/array_agg\(id ORDER BY first_at\)/);
    expect(four).toMatch(/cardinality\(_ids\) > 50/);
  });

  it("clears the note on undo", () => {
    expect(four).toMatch(/SET answered_at = NULL, answer_note = NULL, answer_reply_ids = NULL/);
  });

  it("tells a reply's author once, ever, and tells nobody else", () => {
    expect(four).toMatch(/CONTINUE WHEN _reply = ANY \(_before\)/);
    expect(four).toMatch(/n\.notification_type = 'reply_helped' AND n\.target_id = _reply/);
    expect(four.match(/rc_notify\(/g)?.length).toBe(1);
    expect(four).toContain("rc_notify(_author, _caller, 'reply_helped', NULL, 'post', _reply, 'said your reply helped')");
  });

  it("keeps CS-10's two-argument call, and grants both to signed-in people only", () => {
    expect(code).toMatch(/SELECT public\.set_post_answered\(_post_id, _answered, NULL::text, NULL::uuid\[\]\)/);
    expect(code).toMatch(/REVOKE ALL ON FUNCTION public\.set_post_answered\(uuid, boolean, text, uuid\[\]\) FROM PUBLIC, anon;/);
    expect(code).toMatch(/REVOKE ALL ON FUNCTION public\.set_post_answered\(uuid, boolean\) FROM PUBLIC, anon;/);
    expect(code).toMatch(/GRANT EXECUTE ON FUNCTION public\.set_post_answered\(uuid, boolean\) TO authenticated;/);
    expect(code).not.toMatch(/CASCADE\s*;/i);
    expect(code).not.toMatch(/DROP FUNCTION/i);
  });
});

describe("the CM-05 notification", () => {
  it("follows the replies switch", () => {
    expect(code).toMatch(/WHEN 'reply_helped'\s+THEN 'post_reply'/);
    expect(code).toContain("REVOKE ALL ON FUNCTION public.notification_pref_key(text, text) FROM PUBLIC, anon, authenticated;");
  });
});
