// WD-07 Part 4: the dataset window for builders, into design/audits/wd/wd-07/: adding (empty, with a link, with a file) and editing
// (both fixture datasets), at 1440 and 390, in both themes.
//   E2E_BASE_URL=http://127.0.0.1:8080 npx playwright test -c e2e/wd/playwright.wd.config.ts film-dataset-builder
import { writeFileSync } from "node:fs";

import { test } from "@playwright/test";

import { openWindow } from "./open";

const OUT = "design/audits/wd/wd-07";
const CSV = "design/audits/wd/wd-07/tickets.csv";
const ROWS = ["id,subject,body,team", ...Array.from({ length: 12 }, (_, i) => `T-${147 + i},Refund not received ${i},I was charged twice for the same order,${i % 3 === 0 ? "billing" : i % 3 === 1 ? "delivery" : "product"}`)];

test.beforeAll(() => writeFileSync(CSV, ROWS.join("\n")));

for (const theme of ["dusk", "exhibition"]) {
  for (const width of [1440, 390]) {
    const at = `${theme}-${width}`;
    test(`adding, empty ${at}`, async ({ page }) => {
      await openWindow(page, "/dev/kit/pages/sandbox?build=wd&window=dataset-new", theme, width);
      await page.screenshot({ path: `${OUT}/adding-empty-${at}.png`, fullPage: false });
    });
    test(`adding, with a link ${at}`, async ({ page }) => {
      await openWindow(page, "/dev/kit/pages/sandbox?build=wd&window=dataset-new", theme, width);
      await page.getByRole("radio", { name: /Add a link/ }).click();
      await page.getByLabel("Link", { exact: true }).fill("help-centre/articles");
      await page.getByLabel("What is this data, and what did you use it for here?").fill("Every help article, split into passages for search.");
      await page.getByRole("radio", { name: "Retrieval" }).click();
      await page.screenshot({ path: `${OUT}/adding-link-${at}.png` });
    });
    test(`adding, with a file ${at}`, async ({ page }) => {
      await openWindow(page, "/dev/kit/pages/sandbox?build=wd&window=dataset-new", theme, width);
      await page.getByRole("radio", { name: /Inspect a file/ }).click();
      await page.locator('[data-testid="dataset-file"]').setInputFiles(CSV);
      await page.getByTestId("structure-line").waitFor();
      await page.getByLabel("What is this data, and what did you use it for here?").fill("A sample of last month’s support tickets, names and emails removed.");
      await page.getByRole("radio", { name: "Examples" }).click();
      await page.screenshot({ path: `${OUT}/adding-file-${at}.png` });
      // The body scrolled to its end.
      await page.getByTestId("modal-body").evaluate((el) => el.scrollTo(0, el.scrollHeight));
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${OUT}/adding-file-lower-${at}.png` });
    });
    for (const [name, key] of [["tickets", "dataset-builder"], ["help-articles", "dataset2-builder"]]) {
      test(`editing ${name} ${at}`, async ({ page }) => {
        await openWindow(page, `/dev/kit/pages/sandbox?build=wd&window=${key}`, theme, width);
        await page.screenshot({ path: `${OUT}/editing-${name}-${at}.png` });
        await page.getByTestId("modal-body").evaluate((el) => el.scrollTo(0, el.scrollHeight));
        await page.waitForTimeout(200);
        await page.screenshot({ path: `${OUT}/editing-${name}-lower-${at}.png` });
      });
    }
  }
}
