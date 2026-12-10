// SW-11a Part 6: the pictures that need a real page on the in-memory database (the rest come from `design/audits/sw/sw-11a-shots.cjs`
// on the dev pages). Each is exactly the window's width, at 1440 and 390, in both themes, written to design/audits/sw/sw-11a/.
//
//   count-line, session-note   the build page, and its Session 1 window with the last section "Note"
//   reply-suggestion   an OpenBuilds reply's suggestion box with a tile added to the step's group
//
// Run: `PW_CHROMIUM_PATH=... E2E_PORT=8080 npx playwright test e2e/audit/sw-11a-shots.spec.ts --trace off --project=desktop`.
// Nothing here asserts anything about the look: `e2e/sw/*.spec.ts` assert. This writes the pictures.

import { expect, test, type Page } from "@playwright/test";

import { installWorld, newWorld } from "../tier3/support/openbuildsWorld";
import { openRouter } from "../sw/support/router";

const OUT = "design/audits/sw/sw-11a";
const WIDTHS = [{ width: 1440, height: 1000 }, { width: 390, height: 900 }] as const;
const THEMES = ["noon", "dusk"] as const;

async function theme(page: Page, name: (typeof THEMES)[number]) {
  await page.evaluate((value) => {
    document.documentElement.setAttribute("data-theme", value);
    document.documentElement.setAttribute("data-room", value);
    try { window.localStorage.setItem("theme", value === "dusk" ? "dark" : "light"); } catch { /* a storage-less context */ }
  }, name);
}

for (const size of WIDTHS) {
  for (const room of THEMES) {
    test.describe(`${room} at ${size.width}`, () => {
      test.use({ viewport: { width: size.width, height: size.height }, colorScheme: room === "dusk" ? "dark" : "light" });

      test("count line and session note on the build page", async ({ page }) => {
        await openRouter(page, "/b2/router", { sessionNote: "Session 1 was the planning chat. I kept the tone plain and gave it three teams to route to." });
        await theme(page, room);
        await expect(page.getByText(/^2 sessions · 1 agent · 3 steps$/)).toBeVisible();
        await page.screenshot({ path: `${OUT}/count-line-${room}-${size.width}.png` });
        await page.getByRole("button", { name: "Session 1 · Claude", exact: true }).click();
        const window = page.getByRole("dialog").first();
        await expect(window.getByText("Note", { exact: true })).toBeVisible();
        await window.getByText("Note", { exact: true }).scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${OUT}/session-note-${room}-${size.width}.png` });
      });

      test("reply suggestion", async ({ page }) => {
        const world = newWorld();
        world.posts[0].attachments = [{ position: 0, kind: "build", build_id: "b1", node_id: null, part_key: null, session_key: null, media_path: null, media_kind: null, snapshot: null }];
        await installWorld(page, world, { signedIn: true });
        await page.goto("/openbuilds/topics/p1");
        await theme(page, room);
        await page.getByRole("button", { name: /^Step 1 · Prompt/ }).click();
        await page.getByRole("menuitem", { name: "Reply on this step" }).click();
        const box = page.getByTestId("reply-box");
        // A phone offers the suggestion in the Attach work sheet, a desktop reply box as a button of its own.
        if (size.width < 768) {
          await page.getByRole("button", { name: "Attach work" }).click();
          await page.getByRole("button", { name: "Suggest an edit to Step 1 · Prompt" }).click();
        } else await box.getByRole("button", { name: "Suggest an edit to Step 1 · Prompt" }).click();
        await page.getByRole("textbox", { name: "Text, Step 1 · Prompt" }).fill("Read the CV and its cover letter.");
        await box.scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${OUT}/reply-suggestion-${room}-${size.width}.png` });
      });
    });
  }
}
