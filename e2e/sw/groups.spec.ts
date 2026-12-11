// SW-02 — steps are groups: Sent together, Undo, Send separately and the window's "Sent with it", working in a browser.
//
// WHY /dev/kit. The real composer needs a signed-in maker and a build they own. The dev page draws the same List, selection
// bar, notice and prompt window from the ticket router build (`src/dev/fixtures/grouped.ts`), before Sent together: the
// dataset (tickets.csv) and the repository (owner/support-bot) are Steps 2 and 3 of their own. Its writes go to a tree kept
// in memory (`moveMemory.ts`, the planners the composer's writers use), the dev page's stand-in for the database, so nothing
// here signs in or reaches a server.
//
// SW-07a Part 3: since SW-05a the repository (owner/support-bot, a model-context repository) sits on Session 1's setup line,
// not in the List, so Session 1 starts as two steps: Step 1 (with its picture and its output, 1.2 and 1.3) and Step 2, the
// dataset. The spec sends those two together, takes the numbers the page draws, and checks the repository stays on the setup
// line throughout.
//
// BY KEYBOARD. Each of Session 1's two steps is chosen with Ctrl+Space on the focused card (the keydown carries the key the
// selection reads), and the selection bar's Sent together is reached with Tab and pressed with Enter. Focus is put on each card
// directly: in the composer the arrows choose plainly (and so end a selection) and Right stops at a session head's title
// field, so the List itself offers no keyboard route from one chosen card to the next. The PR reports that gap.

import { expect, test, type Page } from "@playwright/test";

const PAGE = "/dev/kit/pages/connected?shot=groups-live&build=grouped";

const step = (page: Page, label: RegExp) => page.getByRole("group", { name: label });

/** The repository stays on Session 1's setup line, never a step. */
async function expectRepoOnSetupLine(page: Page) {
  await expect(page.getByTestId("together-line").first()).toContainText("owner/support-bot");
  await expect(step(page, /owner\/support-bot/)).toHaveCount(0);
}

async function openList(page: Page) {
  await page.goto(PAGE);
  await expect(page.getByTestId("grouped-live")).toBeVisible();
  // Before: two steps of their own in Session 1, the dataset Step 2; Session 2's prompt is Step 3.
  await expect(step(page, /^Step 2: tickets\.csv/)).toBeVisible();
  await expect(step(page, /^Step 3: Build the router/)).toBeVisible();
  await expectRepoOnSetupLine(page);
}

/** Session 1's two steps, chosen and sent together, by keyboard. */
async function sendTogetherByKeyboard(page: Page) {
  for (const label of [/^Step 1: Plan the ticket router/, /^Step 2: tickets\.csv/]) {
    const card = step(page, label);
    await card.focus();
    await expect(card).toBeFocused();
    await page.keyboard.press("Control+Space");
  }
  const together = page.getByTestId("selection-sent-together");
  await expect(together).toBeVisible();
  await expect(together).toHaveAccessibleName("Sent together");
  for (let i = 0; i < 40 && !(await together.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(together).toBeFocused();
  await page.keyboard.press("Enter");
}

async function expectGrouped(page: Page) {
  const first = step(page, /^Step 1: Plan the ticket router/);
  await expect(first.getByTestId("group-label-sent")).toHaveText("Sent with it");
  // The dataset is sent with Step 1 first, and the picture and the output it already had follow it.
  await expect(step(page, /^Step 1\.2 · Dataset · Part of Step 1: tickets\.csv/)).toBeVisible();
  await expect(step(page, /^Step 1\.3 · File · Part of Step 1: categories\.png/)).toBeVisible();
  await expect(step(page, /^Step 1\.4 · Output · Part of Step 1: routing-plan\.md/)).toBeVisible();
  // Each step after moves up: the prompt of Session 2 is Step 2 now.
  await expect(step(page, /^Step 2: Build the router/)).toBeVisible();
  await expect(step(page, /^Step 2: tickets\.csv/)).toHaveCount(0);
  await expectRepoOnSetupLine(page);
}

async function expectLoose(page: Page) {
  await expect(step(page, /^Step 2: tickets\.csv/)).toBeVisible();
  await expect(step(page, /^Step 3: Build the router/)).toBeVisible();
  // Nothing of the dataset is left inside Step 1 (its picture is still sent with it, so its label stays).
  await expect(step(page, /^Step 1\.\d+ · Dataset · Part of Step 1/)).toHaveCount(0);
  await expect(step(page, /^Step 1\.2 · File · Part of Step 1: categories\.png/)).toBeVisible();
  await expectRepoOnSetupLine(page);
}

test("Sent together, by keyboard: Session 1's dataset goes inside Step 1, numbered 1.2", async ({ page }) => {
  await openList(page);
  await sendTogetherByKeyboard(page);
  await expectGrouped(page);
  await expect(page.getByText("Sent with Step 1", { exact: true })).toBeVisible();
  await expect(page.getByTestId("selection-sent-together")).toHaveCount(0);
});

test("Undo puts the two steps back as they were", async ({ page }) => {
  await openList(page);
  await sendTogetherByKeyboard(page);
  await expectGrouped(page);
  await page.getByRole("button", { name: "Undo" }).click();
  await expectLoose(page);
});

test("Send separately, in Step 1's menu, makes each tile a step of its own again, in the same order", async ({ page }) => {
  await openList(page);
  await sendTogetherByKeyboard(page);
  await expectGrouped(page);
  const first = step(page, /^Step 1: Plan the ticket router/);
  await first.getByRole("button", { name: "Step 1 options" }).first().click();
  await page.getByRole("menuitem", { name: "Send separately" }).click();
  await expectLoose(page);
  await expect(page.getByText("Sent separately", { exact: true })).toBeVisible();
  // Its menu no longer offers it: nothing is sent with Step 1 now.
  await step(page, /^Step 1: Plan the ticket router/).getByRole("button", { name: "Step 1 options" }).first().click();
  await expect(page.getByRole("menuitem").first()).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Send separately" })).toHaveCount(0);
});

test("the prompt window lists what was sent with the step, under Sent with it", async ({ page }) => {
  await openList(page);
  await sendTogetherByKeyboard(page);
  await expectGrouped(page);
  await step(page, /^Step 1: Plan the ticket router/).dblclick({ position: { x: 24, y: 12 } });
  const window = page.getByRole("dialog");
  await expect(window).toBeVisible();
  const rows = window.getByTestId("sent-with-rows");
  await expect(rows).toBeVisible();
  await expect(window.getByText("Sent with it", { exact: true })).toBeVisible();
  await expect(rows).toContainText("1.2");
  await expect(rows).toContainText("tickets.csv");
  // Only the dataset is a step sent with it; the picture and the output it had are its attachments, drawn on the List.
  await expect(rows.getByRole("button")).toHaveCount(1);
});
