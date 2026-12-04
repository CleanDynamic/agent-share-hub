// CS-14b: the two migrations, read as text. They are written, not applied: Miles applies them after a backup.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const find = (suffix: string) => readdirSync("supabase/migrations").find((name) => name.endsWith(suffix));
const readerFile = find("_cs14b_readers.sql");
const dropFile = find("_cs14b_drop.sql");
const read = (name: string | undefined) => (name ? readFileSync(`supabase/migrations/${name}`, "utf8") : "");
const readers = read(readerFile).replace(/--[^\n]*/g, "");
const drop = read(dropFile).replace(/--[^\n]*/g, "");

const DROPPED_COLUMNS = ["reproduction_count", "last_confirmed_at", "last_confirmed_model", "completeness", "monetisation_type", "price_gbp", "donation_enabled"];
const DROPPED_TABLES = [
  "request_offers", "request_claims", "solution_votes", "solution_comments", "solution_acceptance_log", "solutions",
  "bounty_author_review", "bounty_comment_reactions", "bounty_discussion_comments", "bounty_comment_last_read", "bounty_deadline_extensions",
  "bounty_me_too_marks", "bounty_me_too", "bounty_response_verifications", "bounty_responses", "meta_bounty_pledges", "meta_bounty_sub_definitions",
  "bounties", "build_reproductions", "user_progress",
];

describe("the CS-14b readers migration", () => {
  it("exists, and runs before the drop", () => {
    expect(readerFile && dropFile).toBeTruthy();
    expect((readerFile ?? "") < (dropFile ?? "")).toBe(true);
  });

  it("replaces get_build_feed and get_profile_feed, among the other readers", () => {
    for (const fn of ["get_build_feed", "get_profile_feed", "get_profile_side", "search_build_ids", "rebuild_tree", "gallery_facets_base", "handle_new_user"]) {
      expect(readers, fn).toMatch(new RegExp(`CREATE (OR REPLACE )?FUNCTION public\\.${fn}\\(`));
    }
  });

  it("names no dropped column or table in the text of what it writes", () => {
    for (const column of DROPPED_COLUMNS) expect(readers, column).not.toMatch(new RegExp(`\\b${column}\\b`));
    for (const table of DROPPED_TABLES) expect(readers, table).not.toMatch(new RegExp(`\\b${table}\\b`));
    expect(readers).not.toMatch(/\bp\.level\b|\bprofiles\.level\b/);
  });
});

describe("the CS-14b drop migration", () => {
  const at = (needle: RegExp) => drop.search(needle);

  it("uses IF EXISTS on every drop", () => {
    for (const line of drop.split("\n").filter((l) => /^\s*(DROP TABLE|DROP TRIGGER|ALTER TABLE .* DROP COLUMN)/.test(l))) {
      expect(line, line).toMatch(/IF EXISTS/);
    }
    expect(drop).not.toMatch(/CASCADE/i);
  });

  it("drops every table once", () => {
    for (const table of DROPPED_TABLES) {
      expect(drop.match(new RegExp(`DROP TABLE IF EXISTS public\\.${table};`, "g"))?.length, table).toBe(1);
    }
  });

  it("drops every builds column, and profiles.level", () => {
    for (const column of DROPPED_COLUMNS) expect(drop, column).toMatch(new RegExp(`ALTER TABLE public\\.builds DROP COLUMN IF EXISTS ${column};`));
    expect(drop).toMatch(/ALTER TABLE public\.profiles DROP COLUMN IF EXISTS level;/);
  });

  it("goes in a safe order: triggers, then the guard, then the tables, then the columns", () => {
    const firstTrigger = at(/DROP TRIGGER IF EXISTS/);
    const guard = at(/DO \$check\$/);
    const firstTable = at(/DROP TABLE IF EXISTS/);
    const firstColumn = at(/DROP COLUMN IF EXISTS/);
    expect(firstTrigger).toBeGreaterThan(-1);
    expect(firstTrigger).toBeLessThan(guard);
    expect(guard).toBeLessThan(firstTable);
    expect(firstTable).toBeLessThan(firstColumn);
    // The bounties and solutions point at each other, so their links go before either goes.
    expect(at(/DO \$fk\$/)).toBeLessThan(firstTable);
    // The side column's setting is stripped before the check that would refuse it is tightened.
    expect(at(/profile_settings - 'level_visible'/)).toBeLessThan(at(/CREATE OR REPLACE FUNCTION public\.profile_settings_ok/));
    expect(at(/profile_settings - 'level_visible'/)).toBeLessThan(firstTable);
  });

  it("regenerates nothing but the settings check that stops allowing level_visible", () => {
    const made = [...drop.matchAll(/CREATE (?:OR REPLACE )?(?:FUNCTION|TABLE|VIEW|TRIGGER|POLICY)\s+([\w.]+)/g)].map((m) => m[1]);
    expect(made).toEqual(["public.profile_settings_ok"]);
  });
});
