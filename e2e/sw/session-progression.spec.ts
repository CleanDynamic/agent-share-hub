// SW-06 — the Session progression, in a browser, by keyboard only: every question with Enter as Next, then the review; and one
// answer changed from the review's Edit.
//
// WHY /dev/kit. The real composer needs a signed-in builder and a build they own. The dev page opens the same window
// (`SessionDialog`) on the sandbox build's session (`?build=ca28&window=session`), with handlers that write nowhere; the window's own
// state is what the review reads, so nothing here signs in or reaches a server.

import { expect, test, type Page } from "@playwright/test";

const PAGE = "/dev/kit/pages/sandbox?build=ca28&window=session";

const title = (page: Page) => page.getByTestId("progression-title");
const eyebrow = (page: Page) => page.getByTestId("progression-eyebrow");
const reviewRow = (page: Page, question: string) => page.getByTestId("review-row").filter({ hasText: question });

/** Tab until `target` has focus (the window keeps focus inside it). */
async function tabTo(page: Page, target: ReturnType<Page["getByRole"]>) {
  for (let i = 0; i < 60 && !(await target.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(target).toBeFocused();
}

test("the session progression, completed by keyboard only", async ({ page }) => {
  await page.goto(`${PAGE}&question=harness`);
  await expect(title(page)).toHaveText("Which harness?");
  await expect(eyebrow(page)).toHaveText("Session 2 · Question 1 of 7");
  // Focus is on the question; Enter is Next.
  await expect(title(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("Which model?");
  await expect(title(page)).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(title(page)).toHaveText("Where did it work?");
  await tabTo(page, page.getByRole("radio", { name: "Not said" }).first());
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: "The builder's machine" })).toBeChecked();
  // Isolation is asked once it says where it worked.
  await expect(page.getByRole("radiogroup", { name: "Isolation" })).toBeVisible();
  await page.keyboard.press("Enter");

  await expect(title(page)).toHaveText("What could it do without asking?");
  await tabTo(page, page.getByRole("radio", { name: "Not said" }));
  await page.keyboard.press("ArrowUp");
  await expect(page.getByRole("radio", { name: "AI reviewer, then asks you when unsure · auto" })).toBeChecked();
  await expect(page.getByText("Claude Code: it blocks risky actions rather than asking")).toBeVisible();
  await page.keyboard.press("Enter");

  for (const question of ["What was set up first?", "What was it for?", "Time, tokens and cost"]) {
    await expect(title(page)).toHaveText(question);
    await expect(title(page)).toBeFocused();
    await page.keyboard.press("Enter");
  }

  await expect(title(page)).toHaveText("Review");
  await expect(reviewRow(page, "Where did it work?")).toContainText("The builder's machine");
  // SW-06a P2: one label everywhere, the same as the option's; no "calls this".
  await expect(reviewRow(page, "What could it do without asking?")).toContainText("AI reviewer, then asks you when unsure · auto");
  await expect(page.getByRole("dialog")).not.toContainText("calls this");
  const save = page.getByRole("button", { name: "Save" });
  await tabTo(page, save);
});

test("one answer edited from the review, which Next returns to", async ({ page }) => {
  await page.goto(PAGE);
  // The session holds answers: it opens on the review.
  await expect(title(page)).toHaveText("Review");
  await expect(reviewRow(page, "Where did it work?")).toContainText("Not recorded");
  await tabTo(page, page.getByRole("button", { name: "Edit: Where did it work?" }));
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("Where did it work?");
  await expect(page.getByTestId("progression-next")).toHaveText("Review");
  await tabTo(page, page.getByRole("radio", { name: "Not said" }).first());
  await page.keyboard.press("ArrowUp");
  await expect(page.getByRole("radio", { name: "Cloud sandbox" })).toBeChecked();
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("Review");
  await expect(reviewRow(page, "Where did it work?")).toContainText("Cloud sandbox");
});

test("Escape with an answer not saved asks in the footer, and Keep going stays", async ({ page }) => {
  await page.goto(`${PAGE}&question=where`);
  await tabTo(page, page.getByRole("radio", { name: "Not said" }).first());
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("modal-footer")).toContainText("Discard your answers?");
  await expect(page.getByRole("button", { name: "Keep going" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("modal-footer")).not.toContainText("Discard your answers?");
  await expect(title(page)).toHaveText("Where did it work?");
});
