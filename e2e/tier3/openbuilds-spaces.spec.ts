// UX-05, in a real browser: the OpenBuilds feed, a space posted in, and a post hidden by a moderator.
//
// The backend is the in-memory world in support/openbuildsWorld.ts. It cannot prove a policy; it models the one rule these specs
// lean on and leaves the client's own filters to be what is tested.

import { expect, test } from "@playwright/test";

import { ME } from "../tier2/support/supabaseStub";
import { installWorld, newWorld } from "./support/openbuildsWorld";

test("the feed switches to Requests for help, the address changes, and the old list stays until the new one arrives", async ({ page }) => {
  const world = newWorld();
  await installWorld(page, world, { signedIn: false });
  await page.goto("/openbuilds");

  await expect(page.getByRole("heading", { level: 1, name: "OpenBuilds" })).toBeVisible();
  // Signed out: Everyone only, no tabs.
  await expect(page.getByRole("tablist")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Post number 1" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Post number 2" })).toBeVisible();

  world.hold.armed = true;
  await page.getByRole("button", { name: "Requests for help" }).click();
  await expect(page).toHaveURL(/\/openbuilds\?open=1$/);
  // The new read is held: the old list is still drawn, and nothing is mid-fade.
  await expect(page.getByRole("heading", { name: "Post number 1" })).toBeVisible();
  const faded = await page.evaluate(() => {
    const list = document.querySelector('[aria-label="Feed"]');
    return list ? list.getAnimations({ subtree: true }).length : 0;
  });
  expect(faded).toBe(0);
  await expect.poll(() => world.hold.release !== null).toBe(true);
  world.hold.release?.();

  await expect(page.getByRole("heading", { name: "Post number 1" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Post number 2" })).toBeVisible();
  // CM-04: a request for help is read by its kind.
  expect(world.asked.some((asked) => asked.includes("kind=in.") || asked.includes("still_open=eq.true"))).toBe(true);

  // A default value leaves the address.
  await page.getByRole("button", { name: "All posts", exact: true }).click();
  await expect(page).toHaveURL(/\/openbuilds$/);
});

test("a reader posts in a space they run with a step attached, and hides the post; a signed-out reader never sees it", async ({ page, browser }) => {
  const world = newWorld();
  // CM-10: a public space is proposed and reviewed, never made at once, so the reader starts in one they run.
  const hiring = { id: "s-hiring", slug: "hiring-tools", name: "Hiring tools", description: "Screeners and scorers", rules: "", creator_id: ME.id, who_can_post: "anyone", post_order: "newest", default_view: "thread", created_at: "2026-10-02T00:00:00Z" };
  world.spaces.push(hiring);
  world.members.push({ space_id: hiring.id, user_id: ME.id, role: "moderator" });
  await installWorld(page, world, { signedIn: true });
  await page.goto("/openbuilds/spaces/hiring-tools");
  await expect(page.getByRole("heading", { level: 1, name: "Hiring tools" })).toBeVisible();

  // Post in it: words plus an attached step.
  await page.getByRole("button", { name: "Start a post" }).first().click();
  const window = page.getByRole("dialog", { name: "Start a post" });
  await expect(window.getByRole("button", { name: "Space: Hiring tools" })).toBeVisible();
  await window.getByRole("radio", { name: /^Ask for help/ }).check();
  await window.getByRole("textbox", { name: "What is your post about?" }).fill("Can anyone make the scorer faster?");
  await window.getByRole("textbox", { name: /^What are you trying to do/ }).fill("It takes four seconds a CV.");
  await window.getByRole("button", { name: "Attach work" }).click();
  await page.getByRole("button", { name: "Step" }).click();
  await page.getByRole("button", { name: /Rubric/ }).first().click();
  await expect(window.getByRole("group", { name: "Step 2 · Code" })).toBeVisible();
  await window.getByRole("button", { name: "Post", exact: true }).click();

  // The window closes at once and the card is at the top.
  await expect(window).toHaveCount(0);
  const first = page.getByRole("article").first();
  await expect(first.getByRole("heading", { name: "Can anyone make the scorer faster?" })).toBeVisible();
  // The window closes and the card shows before the post is written: wait for the write, then check it.
  await expect.poll(() => world.created.rpc.length).toBeGreaterThan(0);
  expect(world.created.rpc[0]).toMatchObject({ kind: "ask_for_help", title: "Can anyone make the scorer faster?", body: "What are you trying to do, and where are you stuck?\nIt takes four seconds a CV.", attachments: [{ kind: "step", build_id: "b1", node_id: "n2" }] });
  expect(world.created.rpc[0].space_ids).toEqual([hiring.id]);

  // Hide it as a moderator: greyed for the moderator.
  await first.getByRole("button", { name: "Moderate this post" }).click();
  await page.getByRole("menuitem", { name: "Hide" }).click();
  await page.getByRole("textbox", { name: "Reason for hiding" }).fill("Test");
  await page.getByRole("button", { name: "Hide", exact: true }).click();
  await expect(page.getByText("Hidden by @testviewer · only moderators see this")).toBeVisible();

  // Gone for a signed-out reader.
  const context = await browser.newContext();
  const anonymous = await context.newPage();
  await installWorld(anonymous, world, { signedIn: false });
  await anonymous.goto("/openbuilds/spaces/hiring-tools");
  await expect(anonymous.getByRole("heading", { level: 1, name: "Hiring tools" })).toBeVisible();
  await expect(anonymous.getByText("No posts here yet.")).toBeVisible();
  await expect(anonymous.getByText("Can anyone make the scorer faster?")).toHaveCount(0);
  await context.close();
});
