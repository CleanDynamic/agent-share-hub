// CS-10, in a real browser: OpenBuilds posts carry pieces. An attached step is the build page's tile with its Open in line and the
// piece menu; a reply suggests an edit to the step it is about and is drawn marked against it; the person who started the post marks
// it Answered and undoes it.
//
// The backend is the in-memory world in support/openbuildsWorld.ts. It stands in for a database where the CS-10 migration is applied.

import { expect, test } from "@playwright/test";

import { ME } from "../tier2/support/supabaseStub";
import { installWorld, newWorld } from "./support/openbuildsWorld";

const STEP = (position: number, node: string) => ({ position, kind: "step", build_id: "b1", node_id: node, part_key: null, session_key: null, media_path: null, media_kind: null, snapshot: null });
const MINE = { id: ME.id, username: ME.username, display_name: ME.display_name, avatar_url: null };

test("an attached step is the build page's tile with its Open in line and the piece menu", async ({ page }) => {
  const world = newWorld();
  world.posts[0].attachments = [STEP(0, "n1")];
  await installWorld(page, world, { signedIn: true });
  await page.goto("/openbuilds/topics/p1");

  const tile = page.getByTestId("attached-step-tile");
  await expect(tile).toBeVisible();
  await expect(tile.getByTestId("prompt-eyebrow")).toHaveText("Prompt");
  await expect(tile).toContainText("Read the CV.");
  await expect(tile.getByTestId("piece-view-open")).toContainText("Open in Resume screener");

  await tile.getByRole("button", { name: /options$/ }).click();
  await expect(page.getByRole("menuitem", { name: "Copy link" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Rebuild from here" })).toBeVisible();
});

test("a reply suggests an edit to the step it is about, and is drawn marked against the step as it was", async ({ page }) => {
  const world = newWorld();
  world.posts[0].attachments = [{ position: 0, kind: "build", build_id: "b1", node_id: null, part_key: null, session_key: null, media_path: null, media_kind: null, snapshot: null }];
  await installWorld(page, world, { signedIn: true });
  await page.goto("/openbuilds/topics/p1");

  await page.getByRole("button", { name: /^Step 1 · Prompt/ }).click();
  await page.getByRole("menuitem", { name: "Reply on this step" }).click();
  const box = page.getByTestId("reply-box");
  await box.getByRole("button", { name: "Suggest an edit to Step 1 · Prompt" }).click();
  // SW-11a: the reply's suggestion is drawn by the comment box's own editor (`WorkBox`), not a box of its own.
  await expect(box.getByTestId("piece-tile-kind")).toHaveText("Prompt · Suggestion");
  await box.getByRole("textbox", { name: "Text, Step 1 · Prompt" }).fill("Read the CV and its cover letter.");
  await box.getByRole("button", { name: "Reply", exact: true }).click();

  await expect.poll(() => world.created.rpc.length).toBeGreaterThan(0);
  const attachment = (world.created.rpc[0].attachments as { kind: string; build_id: string; node_id: string; snapshot: Record<string, unknown> }[])[0];
  expect(attachment).toMatchObject({ kind: "step", build_id: "b1", node_id: "n1" });
  expect(attachment.snapshot).toMatchObject({ suggestion: true, payload: { text: "Read the CV and its cover letter." }, was: { payload: { text: "Read the CV." } } });

  const drawn = page.getByTestId("reply").getByTestId("attached-suggestion");
  await expect(drawn.getByTestId("piece-tile-kind")).toHaveText("Prompt · Suggestion");
  await expect(drawn.getByTestId("words-added")).toContainText("and its cover letter");
});

test("the person who started a post marks it Answered, and undoes it", async ({ page }) => {
  const world = newWorld();
  Object.assign(world.posts[0], { author_id: ME.id, author: MINE });
  await installWorld(page, world, { signedIn: true });
  await page.goto("/openbuilds/topics/p1");

  await expect(page.getByTestId("post-answered")).toHaveCount(0);
  await page.getByRole("button", { name: "Mark as answered" }).click();
  await expect(page.getByTestId("post-answered")).toHaveText("Answered");
  await expect.poll(() => world.created.answered).toEqual([{ _post_id: "p1", _answered: true }]);

  await page.getByRole("button", { name: "Mark as not answered" }).click();
  await expect(page.getByTestId("post-answered")).toHaveCount(0);
  await expect.poll(() => world.created.answered.length).toBe(2);
  expect(world.created.answered[1]).toEqual({ _post_id: "p1", _answered: false });
});

test("someone else's post has no Answered control", async ({ page }) => {
  const world = newWorld();
  await installWorld(page, world, { signedIn: true });
  await page.goto("/openbuilds/topics/p1");
  await expect(page.getByRole("heading", { level: 1, name: "Post number 1" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Mark as (not )?answered/ })).toHaveCount(0);
});
