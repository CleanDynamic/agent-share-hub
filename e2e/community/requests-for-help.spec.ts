// CM-04: requests for help replace Still open. The feed's chips at 1440 (All posts, Requests for help, Not answered): Requests for help
// reads by kind and never lists a Discuss post; Not answered leaves out a request already answered; each request's card says its state.
// Pictures go to test-results/community/ to read beside design/reference/community/08-proposed-ask-for-help.jpg.

import { expect, test } from "@playwright/test";

import { installWorld } from "../tier3/support/openbuildsWorld";
import { obWorld } from "./support/world";

test.use({ viewport: { width: 1440, height: 1100 } });

test("Requests for help leaves out Discuss, Not answered leaves out what is answered, and each card says its state", async ({ page }) => {
  const world = obWorld();
  const set = (id: string, extra: Record<string, unknown>) => Object.assign(world.posts.find((post) => post.id === id)!, extra);
  set("p1", { kind: "ask_for_help", title: "My Lovable app signs in locally but not after deployment", answered_at: null });
  set("p2", { kind: "ask_for_feedback", answered_at: null });
  set("p3", { kind: "ask_for_help", answered_at: "2026-12-16T09:00:00Z" });
  set("p4", { kind: "discuss" });
  await installWorld(page, world, { signedIn: true });

  await page.goto("/openbuilds?scope=everyone");
  const chips = page.getByRole("group", { name: "Show" });
  await expect(chips.getByRole("button", { name: "All posts" })).toHaveAttribute("aria-pressed", "true", { timeout: 30_000 });
  await expect(page.getByText("Claude Code or Cursor for refactoring a large repo?").first()).toBeVisible({ timeout: 30_000 });

  await chips.getByRole("button", { name: "Requests for help" }).click();
  await expect(page).toHaveURL(/open=1/);
  await expect(page.getByText("My Lovable app signs in locally but not after deployment").first()).toBeVisible();
  await expect(page.getByText("Claude Code or Cursor for refactoring a large repo?")).toHaveCount(0);
  await expect(page.getByTestId("post-answered").first()).toBeVisible();
  await expect(page.getByTestId("post-not-answered").first()).toBeVisible();
  await page.screenshot({ path: "test-results/community/cm04-requests-for-help-1440.png" });

  await chips.getByRole("button", { name: "Not answered" }).click();
  await expect(page).toHaveURL(/unanswered=1/);
  await expect(page.getByText("A prompt for pupils comparing two historical accounts")).toHaveCount(0);
  await expect(page.getByText("My Lovable app signs in locally but not after deployment").first()).toBeVisible();
  await expect(page.getByTestId("post-answered")).toHaveCount(0);
  await page.screenshot({ path: "test-results/community/cm04-not-answered-1440.png" });

  await chips.getByRole("button", { name: "All posts" }).click();
  await expect(page).not.toHaveURL(/open=1|unanswered=1/);
  await expect(page.getByText("Claude Code or Cursor for refactoring a large repo?").first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
