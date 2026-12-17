// CM-02: checked before anyone sees it. A post with a fake key comes back to the window with every word kept and says what was found by
// name; a clean post is the author's alone, marked Checking, until the check has passed, and only then does a signed-out reader see it.
// The fake backend answers check-post with the real check (supabase/functions/check-post/core.ts).

import { expect, test } from "@playwright/test";

import { installWorld } from "../tier3/support/openbuildsWorld";
import { obWorld } from "./support/world";

/** Built at run time, so no line of this file holds a key. */
const FAKE_KEY = ["sk", "ant", "api03", "Zq8w".repeat(10)].join("-");

const SIZES = [
  { name: "1440", width: 1440, height: 1000 },
  { name: "390", width: 390, height: 844 },
];

for (const size of SIZES) {
  test.describe(`at ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test("a post with a fake key returns to the window with its words kept, and nothing is written", async ({ page }) => {
      const world = obWorld();
      await installWorld(page, world, { signedIn: true });
      await page.goto("/openbuilds/spaces/apps-and-coding");
      await expect(page.getByRole("heading", { level: 1, name: "Apps and coding" })).toBeVisible({ timeout: 30_000 });

      await page.getByRole("button", { name: "Start a post" }).first().click();
      const window = page.getByRole("dialog", { name: "Start a post" });
      const words = `I set ANTHROPIC_API_KEY=${FAKE_KEY} on Vercel and it still redirects.`;
      await window.getByRole("radio", { name: /^Ask for help/ }).check();
      await window.getByRole("textbox", { name: "What is your post about?" }).fill("Sign-in fails after deploy");
      await window.getByRole("textbox", { name: /^What are you trying to do/ }).fill(words);
      await expect(window.getByTestId("check-reminder")).toContainText("Scanning can't find everything.");
      await window.getByRole("button", { name: "Post", exact: true }).click();

      // The window comes back, with the words, and says what was found by name only.
      const again = page.getByRole("dialog", { name: "Start a post" });
      await expect(again.getByTestId("check-notes")).toContainText("An Anthropic API key in your post.", { timeout: 30_000 });
      await expect(again.getByRole("textbox", { name: /^What are you trying to do/ })).toHaveValue(words);
      await expect(again.getByRole("textbox", { name: "What is your post about?" })).toHaveValue("Sign-in fails after deploy");
      await expect(again.getByTestId("check-notes")).not.toContainText(FAKE_KEY.slice(0, 12));
      // Nothing was written.
      expect(world.created.rpc).toHaveLength(0);
      expect(world.created.checks).toHaveLength(1);
      // Not in the author's own feed either: the card was taken back out.
      await expect(page.getByRole("article").filter({ hasText: "Sign-in fails after deploy" })).toHaveCount(0);
    });

    test("a clean post is Checking for its author and in no one else's feed until the check passes", async ({ page, browser }) => {
      const world = obWorld();
      await installWorld(page, world, { signedIn: true });
      await page.goto("/openbuilds/spaces/apps-and-coding");
      await expect(page.getByRole("heading", { level: 1, name: "Apps and coding" })).toBeVisible({ timeout: 30_000 });

      world.checkHold.armed = true;
      await page.getByRole("button", { name: "Start a post" }).first().click();
      const window = page.getByRole("dialog", { name: "Start a post" });
      await window.getByRole("radio", { name: /^Ask for help/ }).check();
      await window.getByRole("textbox", { name: "What is your post about?" }).fill("Where do Redirect URLs live?");
      await window.getByRole("textbox", { name: /^What are you trying to do/ }).fill("I can't find the setting in Supabase.");
      await window.getByRole("button", { name: "Post", exact: true }).click();

      // The author sees it at once, marked Checking.
      const card = page.getByRole("article").filter({ hasText: "Where do Redirect URLs live?" }).first();
      await expect(card).toBeVisible();
      await expect(card.getByTestId("post-checking")).toHaveText("Checking");
      await expect.poll(() => world.created.checks.length).toBe(1);

      // A signed-out reader does not have it: it is not written.
      const context = await browser.newContext({ viewport: { width: size.width, height: size.height } });
      const anonymous = await context.newPage();
      await installWorld(anonymous, world, { signedIn: false });
      await anonymous.goto("/openbuilds/spaces/apps-and-coding");
      await expect(anonymous.getByRole("heading", { level: 1, name: "Apps and coding" })).toBeVisible({ timeout: 30_000 });
      await expect(anonymous.getByText("My Lovable app signs in locally").first()).toBeVisible();
      await expect(anonymous.getByText("Where do Redirect URLs live?")).toHaveCount(0);
      expect(world.created.rpc).toHaveLength(0);

      // The check passes: it is written, and the reader has it with its real time.
      world.checkHold.release?.();
      await expect.poll(() => world.created.rpc.length).toBe(1);
      await anonymous.reload();
      await expect(anonymous.getByText("Where do Redirect URLs live?")).toBeVisible({ timeout: 30_000 });
      await expect(card.getByTestId("post-checking")).toHaveCount(0);
      await context.close();
    });
  });
}
