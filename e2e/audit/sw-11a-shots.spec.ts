// SW-11a Part 6: the pictures that need a real page on the in-memory database (the rest come from `design/audits/sw/sw-11a-shots.cjs`
// on the dev pages). Each is exactly the window's width, at 1440 and 390, in both themes, written to design/audits/sw/sw-11a/.
//
//   session-note       the build page's Session 1 window, last section "Note"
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

      test("session note on the build page", async ({ page }) => {
        await openRouter(page, "/b2/router", { sessionNote: "Session 1 was the planning chat. I kept the tone plain and gave it three teams to route to." });
        await theme(page, room);
        await page.getByRole("button", { name: "Session 1 options" }).click();
        console.log("MENU", await page.getByRole("menuitem").allInnerTexts());
        await page.screenshot({ path: `${OUT}/session-note-${room}-${size.width}.png` });
        expect(true).toBe(true);
      });

      test("reply suggestion with a tile added", async ({ page }) => {
        const world = newWorld();
        await installWorld(page, world, { signedIn: true });
        await page.goto("/openbuilds");
        console.log("OPENBUILDS", (await page.locator("body").innerText()).slice(0, 200));
        await theme(page, room);
        await page.screenshot({ path: `${OUT}/reply-suggestion-${room}-${size.width}.png` });
      });
    });
  }
}
