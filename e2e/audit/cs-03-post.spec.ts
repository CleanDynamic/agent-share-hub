/* CS-03: the post group above the build. From the dev page (`?shot=page`, and `&post=fold` for the hidden group): hide and show
   it with the keyboard, a reference link in the post selects and scrolls to its piece;
   then the page at 1440, 1180, 900 and 390 wide, open and hidden.

     PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run audit -- cs-03-post

   Written to design/audits/connected/cs-03/<theme>-<width>[-fold].png */

import { mkdirSync } from "node:fs";

import { expect, test, type Page } from "@playwright/test";

const OUT = "design/audits/connected/cs-03";
const PAGE = "/dev/kit/pages/connected?shot=page&fluid=1";
const WIDTHS = [1440, 1180, 900, 390] as const;

const open = async (page: Page, width: number, extra = "", theme: "dusk" | "noon" = "dusk") => {
  await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
  await page.goto(`${PAGE}&theme=${theme}${extra}`);
  await page.getByTestId("build-list").waitFor();
  await page.waitForTimeout(400);
};

test.describe("CS-03 the post group", () => {
  test("hides whole and comes back with Enter and Space, focus going from one button to the other", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await open(page, 1440);

    const head = page.getByTestId("post-group-head");
    await expect(head).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByTestId("post-group-count")).toHaveText("2 posts");
    // The group's body starts at the same left edge as a part's inner content, and the group is above the build summary.
    const group = await page.getByTestId("build-thread").boundingBox();
    const part = await page.getByTestId("workstream-group").first().boundingBox();
    const summary = await page.getByRole("button", { name: "Map" }).boundingBox();
    expect(Math.abs((group?.x ?? 0) - (part?.x ?? 1))).toBeLessThanOrEqual(1);
    expect(Math.abs((group?.width ?? 0) - (part?.width ?? 1))).toBeLessThanOrEqual(1);
    expect((group?.y ?? 0) + (group?.height ?? 0)).toBeLessThan(summary?.y ?? 0);

    await head.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("build-thread")).toBeHidden();
    await expect(page.getByTestId("show-post")).toBeFocused();
    await expect(page.getByTestId("show-post")).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("Space");
    await expect(head).toHaveAttribute("aria-expanded", "true");
    await expect(head).toBeFocused();
    await expect(page.getByTestId("post-group-body")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("?post=fold draws it hidden, with Show post", async ({ page }) => {
    await open(page, 1440, "&post=fold");
    await expect(page.getByTestId("build-thread")).toBeHidden();
    await expect(page.getByTestId("show-post")).toBeVisible();
  });

  test("a reference link in the post selects and scrolls to its piece", async ({ page }) => {
    await open(page, 1440);
    const link = page.locator('[data-testid="post-group-body"] [data-ref^="node:"]').first();
    const to = (await link.getAttribute("data-ref")) ?? "";
    const id = to.slice("node:".length);
    await link.click();
    const tile = page.locator(`[data-node-id="${id}"]`);
    await expect(tile).toBeVisible();
    // The link opens the step's window, as it does on the build page; closing it leaves the step in view.
    await expect(page.getByTestId("full-prompt-window")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("full-prompt-window")).toHaveCount(0);
    await expect(tile).toBeInViewport();
  });

  test("under 768: a full-width row, open with the page", async ({ page }) => {
    await open(page, 390);
    await expect(page.getByTestId("post-group-head")).toHaveAttribute("aria-expanded", "true");
    const box = await page.getByTestId("build-thread").boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(390 - 40);
    await page.getByTestId("post-group-head").click();
    await expect(page.getByTestId("build-thread")).toBeHidden();
  });

  test("screenshots at 1440, 1180, 900 and 390, open and hidden, in Dusk and Noon", async ({ page }) => {
    mkdirSync(OUT, { recursive: true });
    for (const theme of ["dusk", "noon"] as const) {
      for (const width of WIDTHS) {
        for (const fold of [false, true]) {
          await open(page, width, fold ? "&post=fold" : "&post=open", theme);
          await page.screenshot({ path: `${OUT}/${theme}-${width}${fold ? "-fold" : ""}.png`, fullPage: false });
        }
      }
    }
  });
});
