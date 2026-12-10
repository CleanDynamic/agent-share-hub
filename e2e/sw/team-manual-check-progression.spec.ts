// SW-08: the Team, Manual step and Check progressions, in a browser, by keyboard only: each question with Enter on Next, then
// the review.
//
// WHY /dev/kit. The real composer needs a signed-in builder and a build they own. The dev page opens the same windows
// (`AddTeamDialog`, `AddManualStepDialog`, `AddCheckDialog`) with handlers that write nowhere (`?build=ca28&window=team`,
// `&window=manual`, `&window=check`); the window's own state is what the review reads, so nothing here signs in or reaches a server.

import { expect, test, type Locator, type Page } from "@playwright/test";

const PAGE = "/dev/kit/pages/sandbox?build=ca28";

const title = (page: Page) => page.getByTestId("progression-title");
const reviewRow = (page: Page, question: string) => page.getByTestId("review-row").filter({ hasText: question });

/** Tab until `target` has focus (the window keeps focus inside it). */
async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 120 && !(await target.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(target).toBeFocused();
}

/** Tab to Next (or Review) and press it. */
async function next(page: Page) {
  await tabTo(page, page.getByTestId("progression-next"));
  await page.keyboard.press("Enter");
}

/** Next until the review. */
async function toReview(page: Page) {
  for (let i = 0; i < 10 && (await title(page).textContent()) !== "Review"; i++) await next(page);
  await expect(title(page)).toHaveText("Review");
}

/** From the team's first question: Add an agent, its name, the Agent progression to its review, Save. */
async function addAgent(page: Page, name: string) {
  await tabTo(page, page.getByRole("button", { name: "Add an agent" }));
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("What is it called, and what is it for?");
  await tabTo(page, page.getByRole("textbox", { name: "Name" }));
  await page.keyboard.type(name);
  await toReview(page);
  await tabTo(page, page.getByRole("button", { name: "Save" }));
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("Which agents are in it?");
}

test("a team, added by keyboard only", async ({ page }) => {
  await page.goto(`${PAGE}&window=team`);
  await expect(title(page)).toHaveText("Which agents are in it?");
  await tabTo(page, page.getByRole("textbox", { name: "Name" }));
  await page.keyboard.type("Newsletter");
  await addAgent(page, "Planner");
  await addAgent(page, "Writer");
  await expect(page.getByTestId("team-agents")).toContainText("3.1 · Planner");
  await expect(page.getByTestId("team-agents")).toContainText("3.2 · Writer");
  await next(page);

  await expect(title(page)).toHaveText("How do they work together?");
  await tabTo(page, page.getByRole("radio", { name: /Lead with delegates/ }));
  await page.keyboard.press("Space");
  await expect(page.getByRole("radio", { name: /Lead with delegates/ })).toBeChecked();
  await next(page);

  await expect(title(page)).toHaveText("Where do they work?");
  await tabTo(page, page.getByRole("radio", { name: /Each agent in its own git worktree/ }));
  await page.keyboard.press("Space");
  await tabTo(page, page.getByRole("radio", { name: /One at a time/ }));
  await page.keyboard.press("Space");
  await next(page);

  await expect(title(page)).toHaveText("When does it start, and when does it finish?");
  await tabTo(page, page.getByRole("checkbox", { name: "On a schedule" }));
  await page.keyboard.press("Space");
  await tabTo(page, page.getByRole("radio", { name: /^Once/ }));
  await page.keyboard.press("Space");
  await next(page);

  await expect(title(page)).toHaveText("What happens when it finishes?");
  await tabTo(page, page.getByRole("radio", { name: /The lead merges the work/ }));
  await page.keyboard.press("Space");
  await next(page);

  await expect(title(page)).toHaveText("Review");
  await expect(reviewRow(page, "Which agents are in it?")).toContainText("Newsletter: 3.1 · Planner, 3.2 · Writer");
  await expect(reviewRow(page, "How do they work together?")).toContainText("Lead with delegates");
  await expect(reviewRow(page, "Where do they work?")).toContainText("Git worktrees · One at a time");
  await expect(reviewRow(page, "What happens when it finishes?")).toContainText("The lead merges the work");
  await tabTo(page, page.getByRole("button", { name: "Save" }));
});

test("a manual step, added by keyboard only", async ({ page }) => {
  await page.goto(`${PAGE}&window=manual`);
  await expect(title(page)).toHaveText("Who did it?");
  await tabTo(page, page.getByRole("radio", { name: "Someone else" }));
  await page.keyboard.press("Space");
  await tabTo(page, page.getByRole("textbox", { name: "Name or role" }));
  await page.keyboard.type("Editor");
  await next(page);

  await expect(title(page)).toHaveText("Where?");
  await tabTo(page, page.getByRole("button", { name: "Terminal" }));
  await page.keyboard.press("Enter");
  await next(page);

  await expect(title(page)).toHaveText("What was done?");
  await tabTo(page, page.getByRole("textbox", { name: "Line 1" }));
  await page.keyboard.type("Checked the copy");
  // Enter on a line with words adds the next line, and stays on the question.
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Line 2" })).toBeFocused();
  await page.keyboard.type("Approved it");
  await next(page);

  await expect(title(page)).toHaveText("What came of it?");
  await tabTo(page, page.getByRole("radio", { name: "Needed changes" }));
  await page.keyboard.press("Space");
  await next(page);

  await expect(title(page)).toHaveText("Review");
  await expect(reviewRow(page, "Who did it?")).toContainText("Editor");
  await expect(reviewRow(page, "Where?")).toContainText("Terminal");
  await expect(reviewRow(page, "What came of it?")).toContainText("Needed changes");
  await tabTo(page, page.getByRole("button", { name: "Save" }));
});

test("a check, added by keyboard only, says passed and total and never a rate", async ({ page }) => {
  await page.goto(`${PAGE}&window=check`);
  await expect(title(page)).toHaveText("What did it test?");
  await expect(page.getByRole("button", { name: /What it tested/ })).toContainText("Step 2 · Ticket router");
  await tabTo(page, page.getByRole("textbox", { name: "Test description" }));
  await page.keyboard.type("Routes a refund");
  await tabTo(page, page.getByRole("textbox", { name: "Pass criteria" }));
  await page.keyboard.type("It reaches billing");
  await next(page);

  await expect(title(page)).toHaveText("How was it tested?");
  await next(page);

  await expect(title(page)).toHaveText("What happened?");
  await tabTo(page, page.getByRole("textbox", { name: "Passed" }));
  await page.keyboard.type("38");
  await tabTo(page, page.getByRole("textbox", { name: "Total" }));
  await page.keyboard.type("40");
  await next(page);

  await expect(title(page)).toHaveText("Where can it be seen?");
  await expect(page.getByRole("dialog")).not.toContainText(/evidence/i);
  await toReview(page);
  await expect(reviewRow(page, "What did it test?")).toContainText("Step 2 · Ticket router · Routes a refund");
  await expect(reviewRow(page, "What happened?")).toContainText("38 of 40");
  await expect(page.getByRole("dialog")).not.toContainText(/%|\brate\b|\bruns?\b|evidence/i);
  await tabTo(page, page.getByRole("button", { name: "Save" }));
});
