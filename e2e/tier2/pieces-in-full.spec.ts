// CS-13b: a session and a part drawn in full where they are kept or quoted, on the in-memory database (e2e/a11y/fakeDb.ts).
//
// A saved part in Library shows every step and hides them; a session quoted in a comment shows every step and opens its address.

import { expect, test, type Page } from "@playwright/test";

import { installFakeDb, type FakeDb } from "../a11y/fakeDb";
import { MEMBER, signIn } from "../pagestate/network";

const ME = MEMBER.id;
const SAM = "00000000-0000-4000-8000-000000000002";
const BUILD = "10000000-0000-4000-8000-000000000001";
const HOUR = 3_600_000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();

const profiles = [
  { id: ME, username: "me", display_name: "Me", avatar_url: null },
  { id: SAM, username: "sam", display_name: "Sam", avatar_url: null },
];

const build = {
  id: BUILD, creator_id: SAM, slug: "cafe", title: "Café homepage", outcome: "A one-page site.", shape: "app", status: "published", completeness: 60,
  hero_node_id: null, cover_media_id: null, parent_build_id: null, rebuild_note: null, made_with: [], models_used: [], rebuild_count: 0, reproduction_count: 0,
  created_at: ago(500), updated_at: ago(500), published_at: ago(500), making: {},
};

const words = (prefix: string, count: number) => Array.from({ length: count }, (_, at) => ({ id: `${prefix}${at}`, type: "prompt", title: null, note: null, payload: { text: `${prefix} step ${at + 1} words` }, children: [] }));
const session = (key: string, title: string, prefix: string) => ({ key, title, model: "Sonnet 5.5", source: { tool: "claude-code", date: "2026-12-01" }, nodes: words(prefix, 6) });
const SOURCE = { buildId: BUILD, buildTitle: "Café homepage", buildSlug: "cafe", makerId: SAM };
const PART = { type: "part", title: "Design", note: null, payload: {}, sessions: [session("d1", "Theme", "alpha"), session("d2", "Page", "beta")], source: SOURCE };

async function open(page: Page, path: string, seed: Record<string, Record<string, unknown>[]>): Promise<FakeDb> {
  const db = await installFakeDb(page, { profiles, builds: [build], ...seed });
  await signIn(page);
  await page.goto(path, { waitUntil: "load" });
  return db;
}

test.describe("pieces in full (CS-13b)", () => {
  test("a saved part in Library shows every step, hides them, and shows them again", async ({ page }) => {
    await open(page, "/library?kind=parts", {
      saved_items: [{ id: "si-1", user_id: ME, kind: "part", build_id: BUILD, ref: "design", note: null, source_version: null, created_at: ago(30), last_used_at: ago(20), snapshot: PART }],
    });
    const tile = page.getByTestId("library-tile");
    await expect(tile).toContainText("alpha step 1 words");
    await expect(tile).toContainText("alpha step 6 words");
    await expect(tile).toContainText("beta step 1 words");
    await expect(tile).toContainText("beta step 6 words");
    const toggle = tile.getByTestId("piece-view-toggle");
    await expect(toggle).toHaveText("Hide steps");
    await toggle.click();
    await expect(toggle).toHaveText("Show 12 steps");
    await expect(tile).not.toContainText("beta step 6 words");
    await toggle.click();
    await expect(tile).toContainText("beta step 6 words");
  });

  test("a session quoted in a comment shows every step and opens its address", async ({ page }) => {
    const snapshot = { type: "session", title: "Theme", note: null, payload: {}, steps: [], nodes: words("gamma", 5), source: { build_id: BUILD, build_title: "Café homepage", build_slug: "cafe" } };
    await open(page, "/b2/cafe#comments", {
      build_comments: [{ id: "c1", build_id: BUILD, author_id: SAM, body: "Look at this session.", is_hidden: false, created_at: ago(3), parent_id: null, node_id: null, session_key: "d1", part_key: null, work_kind: "quote", snapshot, used_at: null, used_by: null }],
    });
    const quote = page.getByTestId("comment-quote");
    await expect(quote).toContainText("gamma step 1 words");
    await expect(quote).toContainText("gamma step 5 words");
    await quote.getByRole("link", { name: "Open in Café homepage" }).click();
    await expect(page).toHaveURL(/\/b2\/cafe#session-d1/);
  });
});
