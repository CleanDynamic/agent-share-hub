// SW-07a Part 2 — no "run", "runs" or "running" on screen for what an agent, tool, session or step does, in a browser: the
// grouped build's page and each piece's details, its composer, and every window the dev page opens on it (each question of an
// edit window included). The exceptions are exact strings (`src/lib/build/noRunWords.ts`), so a new "run" beside one still fails.
//
// WHY /dev/kit. The real build page and composer need a server and a signed-in builder. The dev page draws the same page, List
// and windows from the ticket router build (`src/dev/fixtures/grouped.ts`), with handlers that write nowhere.

import { expect, test, type Page } from "@playwright/test";

import { runWordsIn } from "../../src/lib/build/noRunWords";

const BASE = "/dev/kit/pages/connected?build=grouped";
const WINDOWS = [
  "prompt-reader",
  "prompt-maker",
  "prompt-maker-s2",
  "session",
  "edit-tool",
  "edit-agent",
  "edit-team",
  "edit-check",
  "edit-code",
  "edit-dataset",
  "edit-decision",
  "edit-manual",
  "edit-repo",
  "edit-result",
  "edit-retrieval",
  "edit-system_prompt",
  "part-dataset",
  "part-repo",
  "part-code",
  "part-agent",
  "part-check",
  "part-session",
  "part-session-sw06a",
];

/** What the page says, its labels for assistive technology included. */
const said = (page: Page) =>
  page.evaluate(() => {
    const labels = [...document.querySelectorAll("[aria-label], [title], [placeholder]")].flatMap((el) => ["aria-label", "title", "placeholder"].map((name) => el.getAttribute(name) ?? ""));
    return [document.body.innerText, ...labels].join("\n");
  });

async function expectNoRun(page: Page, where: string) {
  expect(runWordsIn(await said(page)), where).toEqual([]);
}

test("the build page and each piece's details", async ({ page }) => {
  await page.goto(`${BASE}&shot=page`);
  await expect(page.getByRole("group", { name: /^Step 1: / })).toBeVisible();
  await expectNoRun(page, "build page");
  const names = await page.getByRole("group", { name: /^(Step|Session) / }).evaluateAll((els) => els.map((el) => el.getAttribute("aria-label") ?? ""));
  expect(names.length).toBeGreaterThan(10);
  for (const name of names) {
    // The card is clicked where it stands: the List draws again as the selection moves.
    await page.evaluate((label) => (document.querySelector(`[role="group"][aria-label="${CSS.escape(label)}"]`) as HTMLElement | null)?.click(), name);
    if (/^Step \d+: /.test(name)) await expect(page.getByText("Select a step to see its details")).toHaveCount(0);
    await expectNoRun(page, `build page, ${name}`);
  }
});

test("the composer", async ({ page }) => {
  await page.goto(`${BASE}&shot=groups-live`);
  await expect(page.getByTestId("grouped-live")).toBeVisible();
  await expectNoRun(page, "composer");
});

for (const which of WINDOWS) {
  test(`the ${which} window, each question included`, async ({ page }) => {
    await page.goto(`${BASE}&shot=windows&window=${which}`);
    await expect(page.getByTestId("grouped-window")).toBeVisible();
    await expectNoRun(page, which);
    // A progression opens on its review: each Edit opens one question, and Next goes back to the review.
    const edits = await page.getByTestId("review-row").count();
    for (let at = 0; at < edits; at++) {
      await page.getByTestId("review-row").nth(at).getByRole("button", { name: /^(Edit|Answer)/ }).click();
      await expect(page.getByTestId("progression-title")).toBeVisible();
      await expectNoRun(page, `${which}, question ${at + 1}`);
      await page.getByTestId("progression-next").click();
      await expect(page.getByTestId("progression-review")).toBeVisible();
    }
  });
}
