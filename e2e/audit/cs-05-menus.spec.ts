/* CS-05: the piece menu, from the dev page (`/dev/kit/pages/connected?shot=menus`).

   It opens from the keyboard on a tile, a session head and a part head; its items run in the one order; Escape closes it and puts
   focus back on the button that opened it; a builder sees Edit. Pictures:

     PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run audit -- cs-05-menus

   Written to design/audits/connected/cs-05/<shot>-<width>.png */

import { mkdirSync } from "node:fs";

import { expect, test, type Page } from "@playwright/test";

const OUT = "design/audits/connected/cs-05";
const BASE = "/dev/kit/pages/connected";
const ORDER = (noun: string) => ["Copy", "Copy link", `Comment on this ${noun}`, "Suggest an edit", "Add to a draft", "Save", "Rebuild from here"];

const go = async (page: Page, width: number, query = "") => {
  await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
  await page.goto(`${BASE}?shot=menus&theme=dusk${query}`);
  await page.waitForTimeout(500);
};

/** Focus the button and press Enter: the menu opens from the keyboard. */
async function openFromKeyboard(page: Page, button: ReturnType<Page["getByRole"]>) {
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
}

/** The List the build page draws (the dev page also draws one menu per size above it). */
const list = (page: Page) => page.getByTestId("build-steps");

const labels = (page: Page) => page.getByRole("menuitem").allTextContents();

test.describe("CS-05 the piece menu", () => {
  test("opens from the keyboard on a tile, with the seven items in order, and Escape gives focus back", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await go(page, 1180);
    const tile = list(page).getByRole("button", { name: /^Prompt \d+ options$/ }).first();
    await openFromKeyboard(page, tile);
    expect(await labels(page)).toEqual(ORDER("step"));
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(tile).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("opens from the keyboard on a session head", async ({ page }) => {
    await go(page, 1180);
    const head = list(page).getByRole("button", { name: /^Session \d+ options$/ }).first();
    await openFromKeyboard(page, head);
    expect(await labels(page)).toEqual(ORDER("session"));
    await page.keyboard.press("Escape");
    await expect(head).toBeFocused();
  });

  test("opens from the keyboard on a part head, without Save", async ({ page }) => {
    await go(page, 1180);
    const head = list(page).getByRole("button", { name: /^Part .* options$/ }).first();
    await openFromKeyboard(page, head);
    expect(await labels(page)).toEqual(["Copy", "Copy link", "Comment on this part", "Suggest an edit", "Add to a draft", "Rebuild from here"]);
    await page.keyboard.press("Escape");
    await expect(head).toBeFocused();
  });

  test("a builder sees Edit in the third place after Comment, where Suggest an edit was", async ({ page }) => {
    await go(page, 1180, "&as=builder");
    await openFromKeyboard(page, list(page).getByRole("button", { name: /^Prompt \d+ options$/ }).first());
    const items = await labels(page);
    expect(items).toContain("Edit");
    expect(items).not.toContain("Suggest an edit");
    expect(items.indexOf("Edit")).toBe(3);
  });

  test("signed out, Add to a draft goes to sign in and comes back", async ({ page }) => {
    await go(page, 1180);
    await openFromKeyboard(page, list(page).getByRole("button", { name: /^Prompt \d+ options$/ }).first());
    await page.getByRole("menuitem", { name: "Add to a draft" }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/redirect=%2Fdev%2Fkit%2Fpages%2Fconnected/);
  });

  test("pictures: each size's menu, open, at 1180, 900 and 390", async ({ page }) => {
    mkdirSync(OUT, { recursive: true });
    for (const width of [1180, 900, 390]) {
      for (const size of ["build", "part", "session", "step"]) {
        await go(page, width, `&open=${size}`);
        await expect(page.getByRole("menu")).toBeVisible();
        await page.screenshot({ path: `${OUT}/menu-${size}-${width}.png` });
      }
    }
  });
});
