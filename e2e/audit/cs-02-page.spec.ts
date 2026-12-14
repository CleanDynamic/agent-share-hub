/* CS-02: the build page draws the composer's List, read only. From the dev page (`?shot=page`), with the real List, Details and
   windows: open a build, see its parts and sessions, select a step, open it with Enter, switch to Map and back; then the page at
   1440, 1180, 900 and 390 wide in Dusk and Noon.

     PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run audit -- cs-02-page

   Written to design/audits/connected/cs-02/<theme>-<width>.png */

import { mkdirSync } from "node:fs";

import { expect, test, type Page } from "@playwright/test";

const OUT = "design/audits/connected/cs-02";
const PAGE = "/dev/kit/pages/connected?shot=page&fluid=1";
const WIDTHS = [1440, 1180, 900, 390] as const;

const open = async (page: Page, width: number, theme: "dusk" | "noon" = "dusk") => {
  await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
  await page.goto(`${PAGE}&theme=${theme}`);
  await page.getByTestId("build-list").waitFor();
  await page.waitForTimeout(400);
};

test.describe("CS-02 the build page's List", () => {
  test("shows the parts and sessions, selects a step, opens it with Enter, and switches to Map and back", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await open(page, 1440);

    // Parts and sessions, as the builder laid them out.
    await expect(page.getByTestId("workstream-head")).toHaveCount(2);
    await expect(page.getByTestId("session-head").first()).toBeVisible();
    expect(await page.getByTestId("drag-handle").count()).toBe(0);

    // Part 2 (Build) is open: its first step selects on a click, and Details follows.
    const step = page.locator('[data-node-id="b4"]');
    await step.click();
    await expect(step).toHaveAttribute("data-selected", "true");
    await expect(page.getByTestId("reader-details")).toContainText("Build the homepage");
    await expect(page.getByTestId("full-prompt-window")).toHaveCount(0);

    // Enter opens the step's window; closing returns focus to the same tile.
    await step.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("full-prompt-window")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("full-prompt-window")).toHaveCount(0);
    await expect(step).toBeFocused();

    // List | Map and back.
    await page.getByRole("button", { name: "Map" }).click();
    await expect(page.locator("[data-moment-map]")).toBeVisible();
    await page.getByRole("button", { name: "List" }).click();
    await expect(page.getByTestId("build-list")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("768 to 1023: a click opens the window and Details is not drawn", async ({ page }) => {
    await open(page, 900);
    await expect(page.getByTestId("reader-details")).toHaveCount(0);
    await page.locator('[data-node-id="b4"]').click({ position: { x: 24, y: 12 } });
    await expect(page.getByTestId("full-prompt-window")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-node-id="b4"]')).toBeFocused();
  });

  test("under 768: the phone tiles, and a tap opens the step's sheet", async ({ page }) => {
    await open(page, 390);
    await page.locator('[data-node-id="b4"]').click({ position: { x: 24, y: 12 } });
    await expect(page.getByTestId("full-prompt-window")).toBeVisible();
  });

  for (const theme of ["dusk", "noon"] as const) {
    for (const width of WIDTHS) {
      test(`screenshot ${theme} ${width}`, async ({ page }) => {
        mkdirSync(OUT, { recursive: true });
        await open(page, width, theme);
        // Session 4's prompt selected, so the ring and Details show.
        await page.locator('[data-node-id="b4"]').scrollIntoViewIfNeeded();
        if (width >= 1024) await page.locator('[data-node-id="b4"]').click({ position: { x: 24, y: 12 } });
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${OUT}/${theme}-${width}.png`, fullPage: false });
      });
    }
  }
});
