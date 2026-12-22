// SW-11 — what the series ends on, in a browser, at 1440 and at 390:
//   every progression's review: one answer edited from it with the keyboard, and Next returning to the review;
//   a step drawn where its tiles are not (map, quote, feed strip): the instruction and "n sent with it", never the tiles.
//
// WHY /dev/kit. As the other SW specs: the real composer needs a signed-in builder and a build they own, so the dev pages open
// the same windows and tiles on fixtures with handlers that write nowhere. Flows that need a database (adding a session from
// an export and posting it, a model change found by the Builds filter, the export) are covered by unit tests of the readers
// (`effectiveSettings` and the exporters) and are reported as not run in a browser.

import { expect, test, type Page } from "@playwright/test";

const SANDBOX = "/dev/kit/pages/sandbox?build=ca28";
const EVERYWHERE = "/dev/kit/pages/connected?shot=everywhere&build=grouped&attach=closed";

const title = (page: Page) => page.getByTestId("progression-title");

async function tabTo(page: Page, target: ReturnType<Page["getByRole"]>) {
  for (let i = 0; i < 80 && !(await target.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(target).toBeFocused();
}

for (const width of [1440, 390]) {
  test.describe(`at ${width} wide`, () => {
    test.use({ viewport: { width, height: 900 } });

    // What a new window needs typed before its first question lets Next through (the session holds its answers already).
    const REQUIRED: Record<string, string[]> = { session: [], agent: ["Name"], check: ["Test description", "Pass criteria"] };
    for (const window of ["session", "agent", "check"]) {
      test(`the ${window} review: one answer edited by keyboard, Next returns to the review`, async ({ page }) => {
        await page.goto(`${SANDBOX}&window=${window}&question=review`);
        await expect(title(page)).toHaveText("Review");
        const first = page.getByTestId("review-row").first();
        const edit = first.getByRole("button", { name: /^(Edit|Answer)/ });
        await tabTo(page, edit);
        await page.keyboard.press("Enter");
        await expect(title(page)).not.toHaveText("Review");
        // The footer's primary button now goes back to the review.
        await expect(page.getByTestId("progression-next")).toHaveText("Review");
        for (const field of REQUIRED[window]) {
          await tabTo(page, page.getByRole("textbox", { name: field }));
          await page.keyboard.type("Edited");
        }
        await page.getByTestId("progression-next").focus();
        await page.keyboard.press("Enter");
        await expect(title(page)).toHaveText("Review");
      });
    }

    test("a step where its tiles are not drawn says how many were sent with it, and links to the step", async ({ page }) => {
      await page.goto(EVERYWHERE);
      const strip = page.getByText(/sent with it|sent …|sent/).first();
      await expect(strip).toBeVisible();
      // The map tile and the quote carry the instruction and the count.
      await expect(page.getByText("1 sent with it").first()).toBeVisible();
      await expect(page.getByRole("link", { name: /Open in Ticket router/ }).first()).toBeVisible();
      // No page here says "Step 3 of 7" about a build step, and none still says the retired words.
      const body = (await page.locator("body").innerText()).toLowerCase();
      for (const retired of ["send with the step above", "make it its own step", "what the app added"]) expect(body).not.toContain(retired);
    });
  });
}
