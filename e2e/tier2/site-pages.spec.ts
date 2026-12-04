// CS-13: Home, Builds and Library, end to end, on the in-memory database (e2e/a11y/fakeDb.ts). Nothing reaches the live project.
//
// Home draws a rebuild as a card (its note, "Rebuilt from") that opens the rebuild; Home says which builds have new comments and
// why the reader is told; a Library piece is the shared tile and opens its address; a saved build is a card that opens the build.

import { expect, test, type Page } from "@playwright/test";

import { installFakeDb, type FakeDb } from "../a11y/fakeDb";
import { MEMBER, signIn } from "../pagestate/network";

const ME = MEMBER.id;
const SAM = "00000000-0000-4000-8000-000000000002";
const KOFI = "00000000-0000-4000-8000-000000000003";
const SOURCE = "10000000-0000-4000-8000-000000000001";
const REBUILD = "10000000-0000-4000-8000-000000000002";
const MINE = "10000000-0000-4000-8000-000000000003";

const HOUR = 3_600_000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();

const build = (id: string, over: Record<string, unknown>) => ({
  id, creator_id: SAM, slug: `build-${id.slice(-1)}`, title: "Bakery homepage", outcome: "A one-page site.", shape: "app", status: "published", completeness: 60,
  hero_node_id: null, cover_media_id: null, parent_build_id: null, rebuild_note: null, made_with: [], models_used: [], rebuild_count: 0, reproduction_count: 0,
  created_at: ago(500), updated_at: ago(500), published_at: ago(500), ...over,
});

const profiles = [
  { id: ME, username: "me", display_name: "Me", avatar_url: null },
  { id: SAM, username: "sam", display_name: "Sam", avatar_url: null },
  { id: KOFI, username: "kofi", display_name: "Kofi", avatar_url: null },
];

const feedRow = (over: Record<string, unknown>) => ({
  item_kind: "rebuild", item_at: ago(2), build_id: REBUILD, slug: "bakery-with-form", title: "Bakery with a contact form", outcome: null, shape: "app", cover_media_id: null,
  creator_id: KOFI, creator_username: "kofi", creator_display: "Kofi", creator_avatar: null, reproduction_count: 0, rebuild_count: 0, parent_build_id: SOURCE,
  source_title_at_fork: "Bakery homepage", source_handle_at_fork: "sam", rebuild_note: "Added a contact form for bakeries without Vercel.", repro_note: null, repro_model: null,
  repro_user_username: null, status: "published", made_for: [], last_confirmed_at: null, last_confirmed_model: null, cover_bucket: null, cover_path: null, cover_kind: null,
  cover_poster_path: null, repro_worked: null, ...over,
});

async function open(page: Page, path: string, seed: Record<string, Record<string, unknown>[]>, rpcs: Record<string, unknown> = {}): Promise<FakeDb> {
  const db = await installFakeDb(page, { profiles, ...seed }, { rpcs });
  await signIn(page);
  await page.goto(path, { waitUntil: "load" });
  return db;
}

test.describe("site pages (CS-13)", () => {
  test("Home shows a rebuild as a card with its note and opens the rebuild", async ({ page }) => {
    await open(
      page,
      "/",
      { builds: [build(SOURCE, {}), build(REBUILD, { creator_id: KOFI, slug: "bakery-with-form", title: "Bakery with a contact form", parent_build_id: SOURCE, rebuild_note: "Added a contact form for bakeries without Vercel.", published_at: ago(2) })] },
      { get_build_feed: [feedRow({})] },
    );
    const card = page.getByTestId("home-feed-item").filter({ hasText: "Rebuilt from" }).first();
    await expect(card.getByTestId("home-rebuild-note")).toContainText("contact form");
    await expect(card.getByTestId("rebuilt-from")).toContainText("Bakery homepage");
    await card.getByRole("link", { name: "Bakery with a contact form" }).click();
    await expect(page).toHaveURL(/\/b2\/bakery-with-form/);
  });

  test("Home says which builds have new comments, and why", async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem("bg-home-seen", String(Date.now() - 48 * 3_600_000)));
    await open(page, "/", {
      builds: [build(MINE, { creator_id: ME, slug: "my-bakery", title: "My bakery" })],
      build_comments: [
        { id: "c1", build_id: MINE, author_id: KOFI, body: "Nice.", is_hidden: false, created_at: ago(5), parent_id: null, node_id: null },
        { id: "c2", build_id: MINE, author_id: SAM, body: "Which font?", is_hidden: false, created_at: ago(3), parent_id: null, node_id: null },
        { id: "c3", build_id: MINE, author_id: ME, body: "Thanks.", is_hidden: false, created_at: ago(2), parent_id: "c1", node_id: null },
      ],
    });
    const item = page.getByTestId("home-comment-item");
    await expect(item).toHaveCount(1);
    await expect(item).toContainText("On My bakery");
    await expect(item).toContainText("2 new comments");
    await expect(item).toContainText("because you built this");
    await item.click();
    await expect(page).toHaveURL(/\/b2\/my-bakery#comments/);
  });

  test("Library draws a saved step as the tile and opens the step in its build", async ({ page }) => {
    await open(page, "/library?kind=steps", {
      builds: [build(SOURCE, { slug: "cafe", title: "Café homepage" })],
      saved_items: [
        {
          id: "si-1", user_id: ME, kind: "step", build_id: SOURCE, ref: "n1", note: null, source_version: null, created_at: ago(30), last_used_at: ago(20),
          snapshot: { type: "prompt", title: "Write the Tailwind 4 config", note: null, payload: { text: "Set up Tailwind 4 with the Vite plugin." }, source: { buildId: SOURCE, buildTitle: "Café homepage", buildSlug: "cafe", makerId: SAM, nodeId: "n1" } },
        },
      ],
    });
    const row = page.getByTestId("library-row").first();
    await expect(row.getByTestId("library-tile")).toContainText("Set up Tailwind 4");
    await row.getByTestId("library-row-link").click();
    await expect(page).toHaveURL(/\/b2\/cafe#node-n1/);
  });
});
