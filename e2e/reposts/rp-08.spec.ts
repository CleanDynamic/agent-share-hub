// RP-08: Repost in the step viewer, steps and sessions linked, each step's own comments in a session, and the writer's own work in a
// comment, on the site itself. The draft tests of RP-05 again, for a comment.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { readSample } from "./sample";
import { SCENES, openStep, stepSays, stepViewer } from "./scenes";
import { DESKTOP, PHONE, SIZES, noSideways, openCommunity, repostWindow, said, words, type Size } from "./shared";

const OUT = "design/audits/rp/rp-08";
/** The step pressed is the page's address (CN-11). */
const HERE = /\/b2\/iht-desk-calculator(#node-[\w-]+)?$/;
const onStep = (page: Page) => stepViewer(page).locator("[data-viewer-current]").getAttribute("data-step-id");
const repostOf = (page: Page, size: Size): Locator => stepSays(page, size).getByTestId("step-repost");

test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

for (const size of SIZES) {
  test.describe(size.name, () => {
    test("Repost opens over the step viewer, holds the step still, and comes back to it", async ({ browser }) => {
      test.setTimeout(120_000);
      const { ctx, page, errors } = await openCommunity(browser, size);
      const { STEP } = await readSample();
      await openStep(page);
      const row = stepSays(page, size).getByRole("group", { name: "Actions" }).getByRole("button");
      await expect(repostOf(page, size)).toBeVisible();
      expect((await row.evaluateAll((buttons) => buttons.map((one) => (one as HTMLElement).dataset.testid)))).toEqual([...(size.phone ? ["step-comment"] : []), "step-repost", "step-suggest", "step-copy", "step-save"]);
      const before = await repostOf(page, size).textContent();

      await repostOf(page, size).click();
      await expect(repostWindow(page).getByTestId("original-step")).toContainText("Write the engine from the rules table");
      // Nothing typed, pressed or scrolled in the window reaches the step under it.
      for (const key of ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "PageDown"]) await page.keyboard.press(key);
      expect(await onStep(page)).toBe(STEP[9]);
      await page.keyboard.press("Escape");
      await expect(repostWindow(page)).toHaveCount(0);
      await expect(stepViewer(page)).toBeVisible();
      expect(await onStep(page)).toBe(STEP[9]);
      await expect(repostOf(page, size)).toBeFocused();

      // Back closes the window, and with words asks first. The viewer stays.
      await repostOf(page, size).click();
      await words(page).fill("Constants with the tax year beside them.");
      await page.goBack();
      const ask = page.getByRole("alertdialog", { name: "Keep these words?" });
      await expect(ask).toBeVisible();
      await page.goBack();
      await expect(ask).toHaveCount(0);
      await expect(words(page)).toBeFocused();
      await page.goBack();
      await ask.getByRole("button", { name: "Discard" }).click();
      await expect(repostWindow(page)).toHaveCount(0);
      expect(await onStep(page)).toBe(STEP[9]);

      // Posting returns to it too, with the count up by one.
      await repostOf(page, size).click();
      await words(page).fill("Constants with the tax year beside them.");
      await repostWindow(page).getByRole("button", { name: "Repost", exact: true }).click();
      await said(page, "Posted");
      expect(await onStep(page)).toBe(STEP[9]);
      await expect(repostOf(page, size)).toHaveText(String(Number(before || 0) + 1));
      await expect(page).toHaveURL(HERE);
      await page.goBack();
      await expect(stepViewer(page)).toHaveCount(0);
      await expect(page).toHaveURL(HERE);
      expect(errors).toEqual([]);
      await ctx.close();
    });

    test("the menu beside the title: its five things, Add to a draft and Watch open, and a post about the step over the viewer", async ({ browser }) => {
      test.setTimeout(120_000);
      const { ctx, page, errors } = await openCommunity(browser, size);
      const { STEP } = await readSample();
      await openStep(page);
      const button = stepSays(page, size).getByRole("button", { name: "Step 4 options" });
      await button.click();
      const menu = page.getByRole("menu", { name: "Step 4 options" });
      await expect(menu.getByRole("menuitem")).toHaveText(["Copy link", "Discuss in a space", "Add to a draft", "Watch", /^Rebuild from here/]);
      for (const one of await menu.getByRole("menuitem").all()) await expect(one).toBeInViewport();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      expect(await onStep(page)).toBe(STEP[9]);
      await page.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
      await expect(button).toBeFocused();
      await expect(stepViewer(page)).toBeVisible();

      await button.click();
      await menu.getByRole("menuitem", { name: "Discuss in a space" }).click();
      const post = page.getByRole("dialog", { name: "Start a post" });
      await expect(post).toBeVisible({ timeout: 30_000 });
      // On top: its own title is what is under the middle of it.
      await expect.poll(() => post.evaluate((node) => { const box = node.getBoundingClientRect(); return node.contains(document.elementFromPoint(box.left + box.width / 2, box.top + 60)); })).toBe(true);
      await page.goBack();
      await expect(post).toHaveCount(0);
      expect(await onStep(page)).toBe(STEP[9]);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  });
}

const WIDTHS = [
  { ...DESKTOP, label: "1440" },
  { ...DESKTOP, width: 1180, label: "1180" },
  { ...DESKTOP, width: 900, label: "900" },
  { ...PHONE, label: "390" },
];
for (const [name, scene] of [
  ["step", "20-step-viewer"],
] as const) {
  for (const theme of ["dusk", "noon"] as const) {
    for (const size of WIDTHS) {
      test(`the picture ${name}, ${size.label}, ${theme}`, async ({ browser }) => {
        test.setTimeout(120_000);
        const community = await openCommunity(browser, size, { theme, scale: 2, ...(await SCENES[scene].start?.()) });
        const { ctx, page, errors } = community;
        await SCENES[scene].go(page, community, size);
        await page.waitForTimeout(500);
        await noSideways(page);
        await page.screenshot({ path: `${OUT}/${name}-${size.label}-${theme}.png` });
        expect(errors).toEqual([]);
        await ctx.close();
      });
    }
  }
}
