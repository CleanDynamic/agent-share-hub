// CM-06: one reply box. Attach work opens one menu (posted work, drafts, saved work, a work link); Add a file, Add a step and
// Build a reply sit beside it. A step written in the box goes out as the reply's own step. At 1440 a menu, at 390 a sheet.
// Pictures go to test-results/community/ to read beside design/reference/community/05-proposed-reply.jpg.

import { expect, test } from "@playwright/test";

import { installWorld } from "../tier3/support/openbuildsWorld";
import { obWorld } from "./support/world";

const SIZES = [
  { name: "1440", width: 1440, height: 1100 },
  { name: "390", width: 390, height: 844 },
];

for (const size of SIZES) {
  test.describe(`at ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test("the reply box offers one Attach work menu, a file, a step and Build a reply", async ({ page }) => {
      const world = obWorld();
      await installWorld(page, world, { signedIn: true });
      await page.goto("/openbuilds/topics/p1");
      await expect(page.getByTestId("reply").first()).toBeVisible({ timeout: 30_000 });

      if (size.width > 768) {
        const box = page.getByTestId("reply-box").last();
        await box.scrollIntoViewIfNeeded();
        await expect(box.getByRole("button", { name: "Add a file" })).toBeVisible();
        await expect(box.getByRole("button", { name: "Add a step" })).toBeVisible();
        await expect(box.getByRole("link", { name: "Build a reply" })).toHaveAttribute("href", "/compose/new?reply=p1");
        await box.getByRole("button", { name: "Attach work" }).click();
        const menu = page.getByRole("dialog", { name: "Attach work" });
        for (const label of ["Your posted work", "Your drafts", "Saved work", "Paste a work link"]) await expect(menu.getByText(label, { exact: true })).toBeVisible();
        await page.screenshot({ path: `test-results/community/cm06-attach-work-${size.name}.png` });
        await page.keyboard.press("Escape");

        await box.getByRole("button", { name: "Add a step" }).click();
        await box.getByRole("textbox").first().fill("Read the redirect from the environment.");
        await page.screenshot({ path: `test-results/community/cm06-reply-box-${size.name}.png` });
      } else {
        await page.getByRole("button", { name: /^Reply/ }).last().click();
        await page.getByRole("button", { name: /Attach work|Add work|Attach/ }).first().click();
        const sheet = page.getByRole("dialog").last();
        for (const label of ["Add a file", "Add a step", "Build a reply", "Your posted work"]) await expect(sheet.getByText(label, { exact: true })).toBeVisible();
        await page.screenshot({ path: `test-results/community/cm06-attach-sheet-${size.name}.png` });
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  });
}
