// CM-10: spaces, runners, proposals, moving posts and hiding work, read as text. Written, not applied.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const file = readdirSync("supabase/migrations").find((name) => name.endsWith("_cm10_spaces.sql"));
const code = (file ? readFileSync(`supabase/migrations/${file}`, "utf8") : "").replace(/--[^\n]*/g, "");
const fn = (name: string) => code.slice(code.indexOf(`FUNCTION public.${name}(`), code.indexOf("$$;", code.indexOf(`FUNCTION public.${name}(`)));

describe("the CM-10 migration", () => {
  it("exists", () => expect(file).toBeTruthy());

  it("adds the runner role, makes the creator the first runner and backfills one for every space", () => {
    expect(code).toMatch(/role IN \('member', 'moderator', 'runner'\)/);
    expect(fn("spaces_add_creator_as_moderator")).toMatch(/NEW\.creator_id, 'runner'/);
    expect(code).toMatch(/INSERT INTO public\.space_members[\s\S]*?SELECT s\.id, s\.creator_id, 'runner'[\s\S]*?NOT EXISTS/);
  });

  it("keeps at least one runner: the last one can neither leave nor step down", () => {
    const keep = fn("space_members_keep_a_runner");
    expect(keep).toMatch(/OLD\.role <> 'runner'/);
    expect(keep).toMatch(/RAISE EXCEPTION 'A space keeps at least one runner/);
    expect(code).toMatch(/BEFORE UPDATE OF role OR DELETE ON public\.space_members/);
  });

  it("records a handover, and the runner who hands over moderates", () => {
    expect(code).toMatch(/CREATE TABLE IF NOT EXISTS public\.space_handovers/);
    const hand = fn("hand_over_space");
    expect(hand).toMatch(/viewer_runs_space\(_space\)/);
    expect(hand).toMatch(/SET role = 'runner' WHERE space_id = _space AND user_id = _to/);
    expect(hand).toMatch(/SET role = 'moderator' WHERE space_id = _space AND user_id = _me/);
    expect(hand).toMatch(/INSERT INTO public\.space_handovers/);
  });

  it("lets runners change the space and moderators only its information", () => {
    expect(code).toMatch(/CREATE POLICY "Runners update their spaces"[\s\S]*?viewer_runs_space\(id\)/);
    expect(fn("set_space_info")).toMatch(/viewer_moderates_space\(_space\)/);
    expect(fn("space_info_ok")).toMatch(/jsonb_array_length\(info\) <= 3/);
  });

  it("makes no space at once: every space is proposed and opened by an admin, and none becomes invite only", () => {
    expect(code).toMatch(/DROP POLICY IF EXISTS "Readers create spaces as themselves" ON public\.spaces;/);
    expect(code).not.toMatch(/ON public\.spaces FOR INSERT/);
    expect(fn("spaces_guard_update")).toMatch(/NEW\.who_can_post = 'invite' AND OLD\.who_can_post IS DISTINCT FROM 'invite'/);
    expect(fn("open_space_proposal")).toMatch(/_p\.proposer_id, 'anyone'/);
    expect(code).toMatch(/space_proposals_two_examples CHECK \(public\.proposal_examples_ok\(example_posts\)\)/);
    expect(fn("proposal_examples_ok")).toMatch(/cardinality\(examples\) = 2/);
    expect(code).toMatch(/CREATE POLICY "Proposers and admins read proposals"[\s\S]*?is_admin/);
    expect(fn("open_space_proposal")).toMatch(/is_admin/);
    expect(fn("decline_space_proposal")).toMatch(/is_admin/);
  });

  it("moves a post with a reason and leaves a redirect", () => {
    const move = fn("move_post");
    expect(move).toMatch(/Say why it is moving/);
    expect(move).toMatch(/m\.role IN \('moderator', 'runner'\)/);
    expect(move).toMatch(/INSERT INTO public\.post_moves/);
    expect(code).toMatch(/post_moves_reason_length CHECK/);
  });

  it("reports name the snapshot, with the five reasons", () => {
    expect(code).toMatch(/work_key text GENERATED ALWAYS AS/);
    expect(code).toMatch(/reason IN \('private_data', 'key', 'ownership', 'abuse', 'dangerous'\)/);
    expect(code).toMatch(/a\.work_key = work_reports\.work_key/);
  });

  it("hides a piece everywhere its snapshot appears, and never touches a build", () => {
    const hide = fn("hide_work");
    expect(hide).toMatch(/WHERE work_key = _key AND hidden_by IS NULL/);
    expect(hide).toMatch(/UPDATE public\.work_reports SET status = 'hidden'/);
    expect(hide).not.toMatch(/builds|DELETE/);
    expect(code).not.toMatch(/(UPDATE|DELETE FROM) public\.builds/);
    expect(code).toMatch(/CREATE POLICY "Attachments follow their post"[\s\S]*?hidden_by IS NULL OR public\.viewer_sees_hidden_work/);
    expect(fn("ask_work_review")).toMatch(/p\.author_id = \(select auth\.uid\(\)\)/);
  });

  it("grants its functions to signed-in people only", () => {
    expect(code).toMatch(/REVOKE ALL ON FUNCTION public\.%s FROM PUBLIC, anon/);
    expect(code).toMatch(/GRANT EXECUTE ON FUNCTION public\.%s TO authenticated, service_role/);
    for (const table of ["space_handovers", "post_moves", "space_proposals", "work_reports"]) expect(code).toMatch(new RegExp(`${table} ENABLE ROW LEVEL SECURITY`));
  });

  it("seeds the four starting spaces, run by the account named by its id, and seeds none without one", () => {
    const seed = code.slice(code.lastIndexOf("INSERT INTO public.spaces"));
    expect(seed.match(/\('[a-z-]+', '[^']+'/g)?.length).toBeGreaterThanOrEqual(4);
    expect(seed.match(/, _runner, 'anyone'\)/g)?.length).toBe(4);
    expect(code).toMatch(/_runner_id constant text := '(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?'/);
    expect(code).toMatch(/IF btrim\(_runner_id\) = '' THEN[\s\S]*?RETURN;/);
    expect(code).toMatch(/WHERE p\.id = btrim\(_runner_id\)::uuid;\s*IF _runner IS NULL THEN[\s\S]*?RETURN;/);
    expect(code).not.toMatch(/is_admin ORDER BY p\.created_at/);
  });

  it("holds no subquery in a CHECK constraint (Postgres refuses one); lists are read by immutable functions", () => {
    for (const name of readdirSync("supabase/migrations").filter((entry) => /_(cm01_drop_rewards|cm10_spaces|cm11_still_open|cm11_runner_standing)\.sql$/.test(entry))) {
      const text = readFileSync(`supabase/migrations/${name}`, "utf8").replace(/--[^\n]*/g, "");
      for (const match of text.matchAll(/(?<!WITH )CHECK \(/g)) {
        let depth = 0;
        let end = match.index! + match[0].length - 1;
        for (; end < text.length; end++) {
          if (text[end] === "(") depth++;
          else if (text[end] === ")" && --depth === 0) break;
        }
        expect(text.slice(match.index, end + 1), name).not.toMatch(/\bSELECT\b|\bEXISTS\b/i);
      }
    }
    expect(fn("purpose_examples_ok")).toMatch(/IMMUTABLE/);
    expect(code).toMatch(/spaces_purpose_examples_check CHECK \(public\.purpose_examples_ok\(purpose_examples\)\)/);
  });
});
