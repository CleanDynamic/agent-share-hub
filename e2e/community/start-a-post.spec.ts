// CM-03: Start a post. Four kinds, none chosen until the person chooses; the kind's own questions; the work, where, about this work and
// the check's reminder; Post waits until what the kind needs is there. At 1440 it is a 440 window, at 390 a sheet. Pictures are taken
// to test-results/community/ to read beside design/reference/community/02-proposed-start-a-post.jpg.

import { expect, test } from "@playwright/test";

import { installWorld } from "../tier3/support/openbuildsWorld";
import { obWorld } from "./support/world";

const SIZES = [
  { name: "1440", width: 1440, height: 1100 },
  { name: "390", width: 390, height: 844 },
];

for (const size of SIZES) {
  test.describe(`at ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test("opens with the four kinds and nothing chosen, asks the kind's questions, and posts with a kind line", async ({ page }) => {
      const world = obWorld();
      await installWorld(page, world, { signedIn: true });
      await page.goto("/openbuilds/spaces/apps-and-coding");
      await expect(page.getByRole("heading", { level: 1, name: "Apps and coding" })).toBeVisible({ timeout: 30_000 });

      await page.getByRole("button", { name: "Start a post" }).first().click();
      const window = page.getByRole("dialog", { name: "Start a post" });
      await expect(window.getByTestId("modal-eyebrow")).toHaveText("OpenBuilds");
      await expect(window.getByTestId("modal-place")).toHaveText("Posting in Apps and coding", { timeout: 30_000 });
      await expect(window.getByRole("radio")).toHaveCount(4);
      for (const radio of await window.getByRole("radio").all()) await expect(radio).not.toBeChecked();
      await expect(window.getByRole("button", { name: "Post", exact: true })).toBeDisabled();
      await expect(window.getByTestId("modal-status")).toHaveText("Checked for keys before anyone sees it");

      // The window is 440 wide on a computer and a sheet on a phone, and never scrolls sideways.
      if (size.width > 768) {
        const box = await window.boundingBox();
        expect(Math.round(box?.width ?? 0)).toBe(440);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: `test-results/community/cm03-start-a-post-empty-${size.name}.png` });

      await window.getByRole("radio", { name: /^Ask for help/ }).check();
      await expect(window.getByText("It's fine if you don't know where to start.")).toBeVisible();
      await window.getByRole("textbox", { name: "What is your post about?" }).fill("My Lovable app signs in locally but not after deployment");
      await window.getByRole("textbox", { name: /^What are you trying to do/ }).fill("On localhost, sign-up works. On the Vercel deploy it goes back to the sign-in page with no error.");
      await window.getByRole("textbox", { name: /^What have you tried/ }).fill("I haven't tried much yet. I don't know where to start.");
      await expect(window.getByTestId("check-reminder")).toContainText("Scanning can't find everything.");
      await expect(window.getByRole("button", { name: "Post", exact: true })).toBeEnabled();
      await page.screenshot({ path: `test-results/community/cm03-start-a-post-filled-${size.name}.png` });

      await window.getByRole("button", { name: "Post", exact: true }).click();
      await expect(window).toHaveCount(0);
      const card = page.getByRole("article").filter({ hasText: "My Lovable app signs in locally but not after deployment" }).first();
      await expect(card.getByTestId("post-kind")).toHaveText("Ask for help");
      await expect.poll(() => world.created.rpc.length).toBe(1);
      // The posts were read with the columns and nothing refused them, so the title and kind are written as columns and the body is the rest.
      expect(world.created.rpc[0]).toMatchObject({ still_open: false, kind: "ask_for_help", title: "My Lovable app signs in locally but not after deployment" });
      expect(String(world.created.rpc[0].body)).toContain("On localhost, sign-up works.");
      expect(String(world.created.rpc[0].body)).not.toContain("My Lovable app");
    });

    test("RE-11: Ask for help takes the exact error and more, each shown under its own label", async ({ page }) => {
      const world = obWorld();
      await installWorld(page, world, { signedIn: true });
      await page.goto("/openbuilds/spaces/apps-and-coding");
      await page.getByRole("button", { name: "Start a post" }).first().click({ timeout: 30_000 });
      const window = page.getByRole("dialog", { name: "Start a post" });
      await window.getByRole("radio", { name: /^Ask for help/ }).check();
      await window.getByRole("textbox", { name: "What is your post about?" }).fill("The importer will not start");
      await window.getByRole("textbox", { name: /^What are you trying to do/ }).fill("It should read the sheet. It stops at once.");
      await window.getByRole("button", { name: "Add more detail" }).click();
      const error = window.getByRole("textbox", { name: /^The exact error/ });
      await expect(error).toBeFocused();
      if (size.width < 768) expect((await error.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
      await page.screenshot({ path: `test-results/community/re11-more-detail-${size.name}.png` });
      const said = "Error [ERR_MODULE_NOT_FOUND]: Cannot find module ./src/lib/orders.ts";
      await error.fill(said);
      await window.getByRole("textbox", { name: /^Made with/ }).fill("Claude Code 2.1, Opus 5.5, Node 22.18");
      await window.getByRole("textbox", { name: /^An example/ }).fill("npm start");
      await window.getByRole("textbox", { name: /^Taken out for privacy/ }).fill("The client's name");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await window.getByRole("button", { name: "Post", exact: true }).click();
      await expect.poll(() => world.created.rpc.length).toBe(1);
      expect(String(world.created.rpc[0].body)).toBe(
        `What are you trying to do, and where are you stuck?\nIt should read the sheet. It stops at once.\n\nThe exact error\n${said}\n\nMade with\nClaude Code 2.1, Opus 5.5, Node 22.18\n\nAn example\nnpm start\n\nTaken out for privacy\nThe client's name`,
      );
    });
  });
}
