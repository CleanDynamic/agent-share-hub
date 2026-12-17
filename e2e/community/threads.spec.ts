// CM-09: Your threads and notification levels. Before the migration (post_follows missing) nothing new is drawn; after it, the
// landing page's right column lists the reader's threads and the requests waiting for a first reply, and the post's side panel has
// Notifications. Pictures go to test-results/community/ to read beside design/reference/community/01-proposed-landing.jpg and
// 03-proposed-post.jpg.

import { expect, test } from "@playwright/test";

import { ME } from "../tier2/support/supabaseStub";
import { installWorld } from "../tier3/support/openbuildsWorld";
import { MAYA, SAM, obWorld } from "./support/world";

const SIZES = [
  { name: "1440", width: 1440, height: 1000 },
  { name: "390", width: 390, height: 844 },
];

/** The reader replied in p1 and follows p4; Sam answered the reader's r4 after they last read p1. p2 asks for help and has no reply. */
function following() {
  const world = obWorld();
  const p1 = world.posts.find((post) => post.id === "p1")!;
  const r4 = world.posts.find((post) => post.id === "r4")!;
  world.posts.push({ ...r4, id: "r6", parent_id: "r4", author_id: SAM.id, author: SAM, body: "That works for me too.", attachments: [], created_at: new Date(Date.parse(r4.created_at) + 30 * 60_000).toISOString() });
  for (const post of world.posts) if (post.parent_id === null) post.kind = post.id === "p4" ? "discuss" : "ask_for_help";
  world.posts.find((post) => post.id === "p3")!.answered_at = "2026-12-16T00:00:00Z";
  world.posts.push({ ...world.posts.find((post) => post.id === "p3")!, id: "r7", parent_id: "p3", root_id: "p3", kind: null, author_id: MAYA.id, author: MAYA, body: "Ask for a table." });
  world.follows = [
    { user_id: ME.id, post_id: "p1", level: "direct", suggestions: true, reason: "replied", last_read_at: r4.created_at, created_at: p1.created_at },
    { user_id: ME.id, post_id: "p4", level: "all", suggestions: true, reason: "followed", last_read_at: null, created_at: "2026-12-15T09:00:00Z" },
  ];
  return world;
}

test("before the migration nothing new is drawn", async ({ page }) => {
  await installWorld(page, obWorld(), { signedIn: true });
  await page.goto("/openbuilds/topics/p1");
  await expect(page.getByText("Where do I find Redirect URLs?").first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("post-notifications")).toHaveCount(0);
  await page.goto("/openbuilds");
  await expect(page.getByText("My Lovable app signs in locally").first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Your threads")).toHaveCount(0);
});

for (const size of SIZES) {
  test.describe(`at ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test("Your threads lists what the reader follows, newest event first, with what is new", async ({ page }) => {
      const world = following();
      await installWorld(page, world, { signedIn: true });
      await page.goto("/openbuilds");
      const threads = page.getByRole("region", { name: "Your threads" });
      if (size.width < 1200) {
        // The right column is not drawn at this width.
        await expect(page.getByText("My Lovable app signs in locally").first()).toBeVisible({ timeout: 30_000 });
        await page.screenshot({ path: `test-results/community/cm09-landing-${size.name}.png` });
        return;
      }
      await expect(threads).toBeVisible({ timeout: 30_000 });
      const links = threads.getByRole("link");
      await expect(links.first()).toContainText("My Lovable app signs in locally");
      await expect(links.first()).toContainText("1 new reply");
      await expect(threads.getByText(/You follow this/)).toBeVisible();
      const waiting = page.getByRole("region", { name: "Waiting for a first reply" });
      await expect(waiting.getByRole("link", { name: /Fitting a QLoRA adapter/ })).toBeVisible();
      await expect(waiting.getByRole("link", { name: /Claude Code or Cursor/ })).toHaveCount(0);
      await page.screenshot({ path: `test-results/community/cm09-landing-${size.name}.png` });

      await links.first().click();
      await expect(page).toHaveURL(/topics\/p1/);
    });

    test("Notifications on the post shows the level and changes it", async ({ page }) => {
      const world = following();
      await installWorld(page, world, { signedIn: true });
      await page.goto("/openbuilds/topics/p1");
      const panel = page.getByTestId("post-notifications");
      if (size.width < 768) {
        await expect(page.getByText("Where do I find Redirect URLs?").first()).toBeVisible({ timeout: 30_000 });
      } else {
        await expect(panel).toBeVisible({ timeout: 30_000 });
        await expect(panel.getByRole("radio", { name: "Replies to me and mentions" })).toHaveAttribute("aria-checked", "true");
        await panel.getByRole("radio", { name: "All replies" }).click();
        await expect(panel.getByRole("radio", { name: "All replies" })).toHaveAttribute("aria-checked", "true");
        await expect.poll(() => world.follows?.find((row) => row.post_id === "p1")?.level).toBe("all");
        await panel.getByRole("checkbox", { name: "Suggestions for my work" }).click();
        await expect.poll(() => world.follows?.find((row) => row.post_id === "p1")?.suggestions).toBe(false);
        // Opening the post moved where Continue reading starts.
        expect(Date.parse(world.follows!.find((row) => row.post_id === "p1")!.last_read_at)).toBeGreaterThan(Date.parse("2026-12-17T00:00:00Z"));
      }
      await page.screenshot({ path: `test-results/community/cm09-post-${size.name}.png` });
    });
  });
}
