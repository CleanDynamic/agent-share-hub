// CM-01: the migration that drops dislikes, ratings and the reward columns, read as text. Written, not applied: Miles applies it.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const file = readdirSync("supabase/migrations").find((name) => name.endsWith("_cm01_drop_rewards.sql"));
const code = (file ? readFileSync(`supabase/migrations/${file}`, "utf8") : "").replace(/--[^\n]*/g, "");
const at = (needle: RegExp) => code.search(needle);

describe("the CM-01 migration", () => {
  it("exists", () => expect(file).toBeTruthy());

  it("drops the columns, the function and the table, each only if present, with no CASCADE", () => {
    for (const drop of [
      /ALTER TABLE public\.openbuild_posts DROP COLUMN IF EXISTS reward_gbp;/,
      /ALTER TABLE public\.openbuild_posts DROP COLUMN IF EXISTS closes_at;/,
      /ALTER TABLE public\.spaces\s+DROP COLUMN IF EXISTS rewards_allowed;/,
      /DROP FUNCTION IF EXISTS public\.post_spaces_allow_rewards\(uuid\);/,
      /DROP TABLE IF EXISTS public\.post_reactions;/,
    ]) expect(code).toMatch(drop);
    expect(code).not.toMatch(/CASCADE/i);
    expect(code).not.toContain("openbuild_spaces");
  });

  it("recreates everything that names the columns before it drops them", () => {
    const firstDrop = at(/DROP COLUMN IF EXISTS reward_gbp/);
    expect(at(/CREATE OR REPLACE FUNCTION public\.create_post\(p jsonb\)/)).toBeGreaterThan(-1);
    expect(at(/CREATE OR REPLACE FUNCTION public\.create_post\(p jsonb\)/)).toBeLessThan(firstDrop);
    expect(at(/posts_guard_update/)).toBeLessThan(firstDrop);
    expect(at(/CREATE POLICY "Authors edit, owners and moderators pin and hide"/)).toBeLessThan(firstDrop);
    expect(at(/CREATE POLICY "Authors put their root post in a space"/)).toBeLessThan(firstDrop);
    expect(at(/get_build_feed/)).toBeLessThan(firstDrop);
    expect(at(/DROP FUNCTION IF EXISTS public\.post_spaces_allow_rewards/)).toBeGreaterThan(at(/CREATE POLICY "Authors edit/));
  });

  it("writes the new create_post and policies without a reward or a closing date", () => {
    const from = at(/CREATE OR REPLACE FUNCTION public\.create_post/);
    const afterPolicies = code.slice(from, at(/-- 5\. What nothing reads|DROP FUNCTION IF EXISTS public\.post_spaces_allow_rewards/));
    const insert = afterPolicies.slice(0, afterPolicies.indexOf("RETURN _id;"));
    expect(insert).not.toMatch(/reward_gbp|closes_at/);
    const policies = code.slice(at(/CREATE POLICY "Authors edit/), at(/DROP FUNCTION IF EXISTS public\.post_spaces_allow_rewards/));
    expect(policies).not.toMatch(/reward|rewards_allowed/);
  });

  it("leaves a live create_post that no longer names reward_gbp as it is, so CM-03's kind and title are kept", () => {
    expect(code).toMatch(/position\('reward_gbp' in pg_get_functiondef\('public\.create_post\(jsonb\)'::regprocedure\)\) = 0 THEN[\s\S]*?RETURN;[\s\S]*?EXECUTE \$cm01_def\$\s*CREATE OR REPLACE FUNCTION public\.create_post/);
  });
});
