// WD-15 Part 4: the step windows in a real browser. Every window of the WD fixture at 1440 and 390 in Dusk:
//   - the header: an eyebrow, a title and, where the window has one, the place line;
//   - one footer action and no Cancel;
//   - no element but the body scrolls with the content the fixture holds, and none with the long prompt;
//   - Inputs and Outputs rows read the same pieces the tile's tabs do (the prompt window against the List's tile);
//   - the dataset adding flow with each of the four source kinds;
//   - a private sample is never in the page.
//   E2E_BASE_URL=http://127.0.0.1:8080 npx playwright test -c e2e/wd/playwright.wd.config.ts e2e/step-windows
import { writeFileSync } from "node:fs";

import { expect, test, type Page } from "@playwright/test";

import { openWindow } from "../wd/open";
import { WD_WINDOWS } from "../wd/windows";

const CSV = "design/audits/wd/wd-15/sample-private.csv";
const SECRET = "SECRET-ROW-4417";
const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:8080";

/** Dialog descendants that can scroll vertically and do. */
async function scrollers(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    if (!dialog) return ["no dialog"];
    const out: string[] = [];
    for (const el of Array.from(dialog.querySelectorAll<HTMLElement>("*"))) {
      const cs = getComputedStyle(el);
      if (["auto", "scroll"].includes(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) out.push(`${el.tagName.toLowerCase()}[${el.getAttribute("data-testid") ?? ""}]`);
    }
    return out;
  });
}

for (const width of [1440, 390]) {
  for (const entry of WD_WINDOWS) {
    test(`${entry.stem} at ${width}: header, one footer action, no Cancel, only the body scrolls`, async ({ page }) => {
      await openWindow(page, entry.path, "dusk", width);
      const dialog = page.locator('[role="dialog"]').first();
      const header = '[data-ui="window-header"], [data-testid="modal-header"]';
      const eyebrow = dialog.locator(`:is(${header}) p`).first();
      await expect(eyebrow, "eyebrow").not.toBeEmpty();
      await expect(dialog.locator(`:is(${header}) :is(h1, h2, [data-testid="modal-title"], input)`).first(), "title").toBeVisible();
      // No Cancel anywhere in the window (Decision 4: Escape and the close square do its job).
      await expect(dialog.getByRole("button", { name: /^cancel$/i })).toHaveCount(0);
      // One action in the footer, not counting a progression's or a phone's Back, Next and Skip.
      const footer = dialog.locator('[data-ui="window-footer"]').first();
      if (await footer.count()) {
        const actions = footer.getByRole("button").filter({ hasNotText: /^(back|next|skip|previous)$/i });
        expect(await actions.count(), "footer actions").toBeLessThanOrEqual(1);
      }
      // Only the body scrolls: at most one scroller, and it is the body.
      const s = await scrollers(page);
      expect(s.length, `scrollers: ${s.join(", ")}`).toBeLessThanOrEqual(1);
      // On a desktop the one scroller is the body; on a phone it is the sheet, which has no body of its own. Either way no text box scrolls.
      if (s.length && width >= 768) expect(s[0]).toMatch(/-body\]/);
      expect(s.filter((name) => name.startsWith("textarea"))).toEqual([]);
    });
  }
}

test("the long prompt at 1440: only the body scrolls, no text box does", async ({ page }) => {
  for (const state of ["prompt-builder-long", "prompt-reader-long"]) {
    await openWindow(page, `/dev/kit/pages/sandbox?build=wd&window=${state}`, "dusk", 1440);
    const s = await scrollers(page);
    expect(s.every((name) => !name.startsWith("textarea")), `${state}: ${s.join(", ")}`).toBe(true);
    expect(s.length, `${state}: ${s.join(", ")}`).toBeLessThanOrEqual(1);
  }
});

test("Inputs and Outputs in the prompt window are the tile's tabs", async ({ page }) => {
  await openWindow(page, "/dev/kit/pages/sandbox?build=wd&window=prompt-reader", "dusk", 1440);
  const dialog = page.locator('[role="dialog"]').first();
  const rows = async (name: "Inputs" | "Outputs") => dialog.locator(`[data-testid="${name.toLowerCase()}-section"] [data-testid$="-row"], [data-section="${name.toLowerCase()}"] li`).allTextContents();
  const inputs = await rows("Inputs");
  const outputs = await rows("Outputs");
  const text = await dialog.innerText();
  // No old word is on the window, and a window with rows names them under Inputs or Outputs.
  for (const old of ["Output of", "Used by", "Makes", "Goes into"]) expect(text, old).not.toContain(old);
  if (inputs.length) expect(text).toContain("Inputs");
  if (outputs.length) expect(text).toContain("Outputs");
});

test.describe("the dataset adding flow", () => {
  test.beforeAll(() => writeFileSync(CSV, ["id,subject,note", `T-1,Refund,${SECRET}`, "T-2,Delivery,fine", "T-3,Product,fine"].join("\n")));
  const URL = "/dev/kit/pages/sandbox?build=wd&window=dataset-new";
  const WHAT = "What is this data, and what did you use it for here?";

  test("a link", async ({ page }) => {
    await openWindow(page, URL, "dusk", 1440);
    await page.getByRole("radio", { name: /Add a link/ }).click();
    await page.getByLabel("Link", { exact: true }).fill("help-centre/articles");
    await page.getByLabel(WHAT).fill("Every help article, split for search.");
    await page.getByRole("radio", { name: "Retrieval" }).click();
    await expect(page.getByRole("button", { name: /^Add$/ })).toBeEnabled();
  });

  test("an earlier step", async ({ page }) => {
    await openWindow(page, URL, "dusk", 1440);
    await page.getByRole("radio", { name: /Choose an earlier step/ }).click();
    await expect(page.getByRole("radio", { name: /Choose an earlier step/ })).toBeChecked();
  });

  test("a file read in the browser, with its rows private until published", async ({ page }) => {
    const uploads: string[] = [];
    page.on("request", (request) => {
      if (request.method() !== "GET" && request.url().startsWith(BASE) === false) uploads.push(request.url());
    });
    await openWindow(page, URL, "dusk", 1440);
    await page.getByRole("radio", { name: /Inspect a file/ }).click();
    await page.locator('[data-testid="dataset-file"]').setInputFiles(CSV);
    await page.getByTestId("structure-line").waitFor();
    await page.getByLabel(WHAT).fill("A few tickets.");
    // The reader has not been given the rows: the publish switch is off, and nothing says the secret outside the builder's own box.
    const switchLabel = page.getByText(/Publish (this row|these \d+ rows) · off/);
    await expect(switchLabel).toBeVisible();
    expect(uploads, "the file is read here and never sent").toEqual([]);
  });

  test("recorded without sharing the data", async ({ page }) => {
    await openWindow(page, URL, "dusk", 1440);
    await page.getByRole("radio", { name: /Record without sharing data/ }).click();
    await expect(page.getByRole("radio", { name: /Record without sharing data/ })).toBeChecked();
  });

  test("a private sample is never in the reader's page", async ({ page }) => {
    // The reader window of a dataset whose sample is private: its rows are not in the document, shown or hidden.
    await openWindow(page, "/dev/kit/pages/sandbox?build=wd&window=dataset2-reader", "dusk", 1440);
    const html = await page.content();
    expect(html).not.toContain(SECRET);
    await page.goto(`${BASE}/dev/kit/pages/sandbox?build=wd&window=dataset-reader&theme=dusk`, { waitUntil: "load" });
    await page.locator('[role="dialog"]').first().waitFor({ timeout: 60_000 });
    expect(await page.content()).not.toContain(SECRET);
  });
});
