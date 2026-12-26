// RP-08: Repost in the step viewer, steps and sessions linked, each step's own comments in a session, and the writer's own work in a
// comment, on the site itself. The draft tests of RP-05 again, for a comment.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { readSample } from "./sample";
import { SCENES, allDrawn, openSession, openStep, session, sessionScroll, stepSays, stepViewer } from "./scenes";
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

for (const size of SIZES) {
  test.describe(size.name, () => {
    test("step to session to step, and out one layer at a time", async ({ browser }) => {
      test.setTimeout(150_000);
      const { ctx, page, errors } = await openCommunity(browser, size);
      const { STEP, SESSION } = await readSample();
      const link = () => stepSays(page, size).getByRole("link", { name: "Session 3" });
      const reading = page.getByTestId("session-reading");
      await openStep(page);
      // By keyboard from 768, by touch below it.
      const press = async (at: Locator) => (size.phone ? at.tap() : (await at.focus(), page.keyboard.press("Enter")));
      const out = () => (size.phone ? page.goBack() : page.keyboard.press("Escape"));

      await press(link());
      await expect(session(page)).toHaveAttribute("data-session-key", SESSION.engine);
      await allDrawn(page);
      await expect(reading).toHaveText("Step 4 · 1 of 3");
      // Somewhere else in the session, then one of its steps on its own.
      const number = sessionScroll(page).getByRole("button", { name: "Open Step 5" });
      await number.evaluate((node) => node.scrollIntoView({ block: "center" }));
      const line = await sessionScroll(page).evaluate((node) => node.scrollTop);
      expect(line).toBeGreaterThan(0);
      await press(number);
      await expect(stepViewer(page)).toBeVisible();
      expect(await onStep(page)).toBe(STEP[11]);

      // One layer: the step. The session is on the same line.
      await out();
      await expect(stepViewer(page)).toHaveCount(0);
      await expect(session(page)).toBeVisible();
      expect(await sessionScroll(page).evaluate((node) => node.scrollTop)).toBe(line);
      await expect(number).toBeFocused();

      // Again, and "Session 3" goes back to the session it was opened in.
      await press(number);
      await press(link());
      await expect(stepViewer(page)).toHaveCount(0);
      await expect(session(page)).toBeVisible();
      await expect(reading).toHaveText("Step 5 · 2 of 3");

      // The last layer, then the page: the step this began from made way for the one opened in the session.
      await out();
      await expect(session(page)).toHaveCount(0);
      await expect(stepViewer(page)).toHaveCount(0);
      await expect(page).toHaveURL(HERE);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  });
}

for (const size of SIZES) {
  test.describe(size.name, () => {
    test("under each step of a session, its own Comment and Repost", async ({ browser }) => {
      test.setTimeout(150_000);
      const { ctx, page, errors } = await openCommunity(browser, size);
      await openSession(page, size);
      const foot = page.getByTestId("step-foot").first();
      await expect(foot).toHaveText(/^Comment\s*3\s*Repost\s*4$/);
      await expect(page.getByTestId("step-foot").nth(1)).toHaveText(/^Comment\s*Repost\s*1$/);
      const heading = page.locator("#session-viewer-comments-heading");
      const box = page.locator("#session-viewer-comments [data-comment-words]").first();

      // Something typed about the session, then the step's conversation, and scrolling leaves it alone.
      if (size.phone) await page.getByTestId("session-comment").tap();
      await expect(heading).toHaveText("No comments on this session");
      await box.fill("About all of it");
      if (size.phone) await page.goBack();
      await foot.getByRole("button", { name: "Comment on Step 4, 3 comments" }).click();
      await expect(heading).toHaveText("3 comments on Step 4");
      await expect(box).toBeFocused();
      await box.fill("About the engine");
      if (!size.phone) {
        await sessionScroll(page).evaluate((node) => (node.scrollTop = node.scrollHeight));
        await expect(page.getByTestId("session-reading")).toHaveText("Step 6 · 3 of 3");
        await expect(heading).toHaveText("3 comments on Step 4");
      }
      await page.getByRole("button", { name: "Back to the session" }).click();
      await expect(heading).toHaveText("No comments on this session");
      await expect(heading).toBeFocused();
      await expect(box).toHaveValue("About all of it");
      if (size.phone) await page.goBack();
      await expect(heading).toHaveCount(size.phone ? 0 : 1);
      await foot.getByRole("button", { name: /^Comment on Step 4/ }).click();
      await expect(box).toHaveValue("About the engine");

      // Posted to the step: its count is one more, and the box is empty.
      await page.locator("#session-viewer-comments").getByRole("button", { name: "Post", exact: true }).click();
      await expect(heading).toHaveText("4 comments on Step 4");
      await expect(box).toHaveValue("");
      if (size.phone) await page.goBack();
      await expect(foot.getByRole("button", { name: "Comment on Step 4, 4 comments" })).toBeVisible();

      // Repost, for this step.
      await foot.getByRole("button", { name: "Repost Step 4, 4 reposts" }).click();
      const window = repostWindow(page);
      await expect(window.getByTestId("original-step")).toContainText("Write the engine from the rules table");
      await window.getByRole("button", { name: "Repost", exact: true }).click();
      await expect(window).toHaveCount(0);
      await expect(foot.getByRole("button", { name: "Undo repost of Step 4, 5 reposts" })).toBeVisible();
      await expect(session(page)).toBeVisible();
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
