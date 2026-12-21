// SW-07: the Tool and Agent progressions, in a browser, by keyboard only: each question with Enter on Next, then the review.
//
// WHY /dev/kit. The real composer needs a signed-in builder and a build they own. The dev page opens the same windows
// (`AddToolDialog`, `AddAgentDialog`) with handlers that write nowhere (`?build=ca28&window=tool` and `&window=agent`); the
// window's own state is what the review reads, so nothing here signs in or reaches a server.

import { expect, test, type Locator, type Page } from "@playwright/test";

const PAGE = "/dev/kit/pages/sandbox?build=ca28";

const title = (page: Page) => page.getByTestId("progression-title");
const reviewRow = (page: Page, question: string) => page.getByTestId("review-row").filter({ hasText: question });

/** Tab until `target` has focus (the window keeps focus inside it). */
async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 80 && !(await target.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(target).toBeFocused();
}

/** Tab to Next (or Review) and press it. */
async function next(page: Page) {
  await tabTo(page, page.getByTestId("progression-next"));
  await page.keyboard.press("Enter");
}

test("a tool, added by keyboard only", async ({ page }) => {
  await page.goto(`${PAGE}&window=tool`);
  await expect(title(page)).toHaveText("Which tool?");
  await tabTo(page, page.getByRole("button", { name: /(^|, )Tool$/ }));
  await page.keyboard.press("Enter");
  await page.keyboard.type("github");
  await page.keyboard.press("Enter");
  await next(page);

  await expect(title(page)).toHaveText("How was it connected?");
  await tabTo(page, page.getByRole("button", { name: "MCP server" }));
  await page.keyboard.press("Enter");
  await tabTo(page, page.getByRole("radio", { name: "Local (stdio)" }));
  await page.keyboard.press("Space");
  await expect(page.getByRole("radio", { name: "Local (stdio)" })).toBeChecked();
  await next(page);

  await expect(title(page)).toHaveText("What did it do?");
  await tabTo(page, page.getByRole("radio", { name: "Read only" }));
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: "Read and write" })).toBeChecked();
  await next(page);

  await expect(title(page)).toHaveText("Whose account did it use?");
  await tabTo(page, page.getByRole("radio", { name: "The builder's own account" }));
  await page.keyboard.press("Space");
  await next(page);

  await expect(title(page)).toHaveText("What does it need?");
  await next(page);

  await expect(title(page)).toHaveText("Review");
  await expect(reviewRow(page, "Which tool?")).toContainText("GitHub");
  await expect(reviewRow(page, "How was it connected?")).toContainText("Local (stdio)");
  await expect(reviewRow(page, "What did it do?")).toContainText("Read and write");
  await expect(reviewRow(page, "Whose account did it use?")).toContainText("The builder's own account");
  await tabTo(page, page.getByRole("button", { name: "Save" }));
});

test("an agent, added by keyboard only", async ({ page }) => {
  await page.goto(`${PAGE}&window=agent`);
  await expect(title(page)).toHaveText("What is it called, and what is it for?");
  await tabTo(page, page.getByRole("textbox", { name: "Name" }));
  await page.keyboard.type("Ticket router");
  await tabTo(page, page.getByRole("textbox", { name: "What it is for" }));
  await page.keyboard.type("Routes support tickets");
  await next(page);

  await expect(title(page)).toHaveText("When does it start?");
  await tabTo(page, page.getByRole("checkbox", { name: "When something happened" }));
  await page.keyboard.press("Space");
  await tabTo(page, page.getByRole("textbox", { name: "Triggering event" }));
  await page.keyboard.type("A new ticket");
  await next(page);

  await expect(title(page)).toHaveText("When does it finish?");
  await tabTo(page, page.getByRole("radio", { name: "Once" }));
  await page.keyboard.press("Space");
  await expect(page.getByRole("radio", { name: "Once" })).toBeChecked();
  await next(page);

  // An event start asks how many at once.
  await expect(title(page)).toHaveText("How many at once?");
  await next(page);
  await expect(title(page)).toHaveText("What can it use?");
  await next(page);
  await expect(title(page)).toHaveText("What could it do without asking?");
  await next(page);
  await expect(title(page)).toHaveText("What did it produce?");
  await next(page);

  await expect(title(page)).toHaveText("Review");
  await expect(reviewRow(page, "What is it called, and what is it for?")).toContainText("Ticket router · Routes support tickets");
  await expect(reviewRow(page, "When does it start?")).toContainText("When something happened · A new ticket");
  await expect(reviewRow(page, "When does it finish?")).toContainText("Once");
  await expect(page.getByRole("dialog")).not.toContainText(/\bruns?\b/i);
  await tabTo(page, page.getByRole("button", { name: "Save" }));
});
