/* CS-04: the step, part and session windows on the build page, from the dev page (`/dev/kit/pages/connected`).

   Tab goes round inside a window; Escape closes it and puts focus back on what opened it; the prompt box has focus on open (its
   accent green ring); the sections, the conversation and the footer are there at 1180, 900 and 390 wide. Pictures:

     PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run audit -- cs-04-windows

   Written to design/audits/connected/cs-04/<shot>-<width>.png */

import { mkdirSync } from "node:fs";

import { expect, test, type Page } from "@playwright/test";

const OUT = "design/audits/connected/cs-04";
const BASE = "/dev/kit/pages/connected";
const WIDTHS = [1180, 900, 390] as const;

const go = async (page: Page, width: number, query: string) => {
  await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
  await page.goto(`${BASE}?${query}&theme=dusk`);
  await page.waitForTimeout(500);
};

test.describe("CS-04 step and session windows", () => {
  test("the prompt window reads every detail, the conversation and the footer; the prompt box has focus", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await go(page, 1180, "shot=prompt&open=b4");
    const window_ = page.getByTestId("full-prompt-window");
    await expect(window_).toBeVisible();
    await expect(page.getByTestId("full-prompt-text")).toBeFocused();
    for (const key of ["settings", "applied"]) await expect(page.getByTestId(`reader-section-${key}`)).toBeVisible();
    await expect(page.getByTestId("optional-count")).toHaveCount(0);
    await expect(page.getByTestId("step-conversation").locator("h3")).toHaveText("3 comments");
    await expect(page.getByRole("button", { name: "Comment on Step 4" })).toBeVisible();
    await expect(page.getByTestId("modal-footer").getByRole("button", { name: "Suggest an edit" })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("a titled Response opens the read-only notepad", async ({ page }) => {
    await go(page, 1180, "shot=prompt&open=b4");
    await page.getByTestId("reply-read").getByRole("button", { name: "Open in the notepad" }).click();
    await expect(page.getByTestId("notepad")).toBeVisible();
    await expect(page.getByTestId("notepad-title")).toHaveValue("What it built");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("notepad")).toHaveCount(0);
  });

  test("a used suggestion shows under the Response with the credit under the place line", async ({ page }) => {
    await go(page, 1180, "shot=prompt&open=b5");
    await expect(page.getByTestId("window-credit")).toHaveText("Suggested by @kofi · used 2 Dec");
    await expect(page.getByTestId("step-conversation").locator("h3")).toHaveText("1 suggestion · Used");
    await expect(page.getByTestId("used-suggestion")).toContainText("Was");
  });

  test("a builder sees Edit in place of Suggest an edit", async ({ page }) => {
    await go(page, 1180, "shot=prompt&open=b4&as=builder");
    const footer = page.getByTestId("modal-footer");
    await expect(footer.getByRole("button", { name: "Edit" })).toBeVisible();
    await expect(footer.getByRole("button", { name: "Suggest an edit" })).toHaveCount(0);
  });

  test("Tab stays inside the window", async ({ page }) => {
    await go(page, 1180, "shot=prompt&open=b4");
    await expect(page.getByTestId("full-prompt-text")).toBeFocused();
    for (let press = 0; press < 25; press += 1) {
      await page.keyboard.press("Tab");
      const inside = await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')));
      expect(inside).toBe(true);
    }
  });

  test("Escape closes a window opened from a tile and returns focus to the tile", async ({ page }) => {
    // From 768 to 1023 the Details column is not drawn, so Enter on a step opens its window at once.
    await go(page, 900, "shot=page&fluid=1");
    await page.getByTestId("build-list").waitFor();
    const tile = page.locator('[data-testid="step-card"][data-node-id="b4"]');
    await tile.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("full-prompt-window")).toBeVisible();
    await expect(page.getByTestId("full-prompt-text")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("full-prompt-window")).toHaveCount(0);
    await expect(tile).toBeFocused();
  });

  test("the other kinds: code, check, tool and the session", async ({ page }) => {
    await go(page, 1180, "shot=part&open=node:b7");
    await expect(page.getByTestId("window-credit")).toHaveText("From Tailwind 4 starter by @ana");
    await expect(page.getByRole("button", { name: "Copy code" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Comment on this step" })).toBeVisible();
    await go(page, 1180, "shot=part&open=node:b8");
    await expect(page.getByRole("button", { name: "Suggest an edit" })).toBeVisible();
    await go(page, 1180, "shot=part");
    await expect(page.getByRole("button", { name: "Comment on this session" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Rebuild from here" })).toBeVisible();
    await expect(page.getByTestId("session-comment-count")).toHaveText("4 comments");
  });

  for (const width of WIDTHS) {
    test(`pictures at ${width}`, async ({ page }) => {
      mkdirSync(OUT, { recursive: true });
      const shots: [string, string][] = [
        ["prompt-b4", "shot=prompt&open=b4"],
        ["prompt-b5", "shot=prompt&open=b5"],
        ["code-b7", "shot=part&open=node:b7"],
        ["check-b8", "shot=part&open=node:b8"],
        ["tool-b9", "shot=part&open=node:b9"],
        ["session", "shot=part"],
      ];
      for (const [name, query] of shots) {
        await go(page, width, query);
        const dialog = page.locator('[data-testid="full-prompt-window"], [data-testid="part-window"]').first();
        await expect(dialog).toBeVisible();
        // The window scrolls inside itself: nothing leaves the page sideways.
        const sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        expect(sideways).toBe(false);
        await page.screenshot({ path: `${OUT}/${name}-${width}.png` });
      }
    });
  }
});
