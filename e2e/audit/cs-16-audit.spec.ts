/* CS-16 Part 2: the audits, on the dev page (`/dev/kit/pages/connected`).

   1. Every place in inventory table 1 that the dev page draws: the composer's tile with the notepad layer (`key-text`), a picture
      of each in Noon and Dusk, and the counts written to design/audits/connected/cs-16/places.json for the audit file.
   2. Keyboard: a tile's menu, a step's window, a session's window, a titled box's notepad, the post group, a session and a part each open and close from
      the keyboard, and focus goes back to what opened them.

     PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run audit -- cs-16-audit

   Written to design/audits/connected/cs-16/<place>-<theme>-<width>.png */

import { mkdirSync, writeFileSync } from "node:fs";

import { expect, test, type Page } from "@playwright/test";

const OUT = "design/audits/connected/cs-16";
const BASE = "/dev/kit/pages/connected";

/** Inventory table 1's places, as the dev page draws them. */
const PLACES: { name: string; query: string; width: number }[] = [
  { name: "composer-list", query: "shot=list", width: 1440 },
  { name: "build-page", query: "shot=page&fluid=1", width: 1440 },
  { name: "build-page-map", query: "shot=page&fluid=1&view=map", width: 1440 },
  { name: "build-page-phone", query: "shot=page&fluid=1", width: 390 },
  { name: "comments", query: "shot=comments", width: 1440 },
  { name: "openbuilds-post", query: "shot=post&view=openbuilds", width: 1440 },
  { name: "post-attachment-part", query: "shot=pieces&place=post", width: 1440 },
  { name: "comment-quote-part", query: "shot=pieces&place=comment", width: 1440 },
  { name: "library-steps", query: "shot=pieces&place=library-steps", width: 1440 },
  { name: "post-steps", query: "shot=pieces&place=post-steps", width: 1440 },
  { name: "home", query: "shot=home", width: 1440 },
  { name: "library", query: "shot=library", width: 1440 },
  { name: "use-this", query: "shot=use-this", width: 1440 },
];

const go = async (page: Page, width: number, query: string, theme = "dusk") => {
  await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
  await page.goto(`${BASE}?${query}&theme=${theme}`);
  await page.getByTestId("connected-shot").first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(600);
};

test.describe("CS-16 audits", () => {
  test("every place draws the composer's tile with the notepad layer", async ({ page }) => {
    test.setTimeout(300_000);
    mkdirSync(OUT, { recursive: true });
    const found: Record<string, { tiles: number; layers: number; errors: string[] }> = {};
    for (const place of PLACES) {
      const errors: string[] = [];
      page.removeAllListeners("pageerror");
      page.on("pageerror", (error) => errors.push(error.message));
      for (const theme of ["noon", "dusk"]) {
        await go(page, place.width, place.query, theme);
        if (place.query.includes("view=map")) {
          const map = page.getByRole("button", { name: "Map", exact: true });
          if (await map.count()) await map.first().click();
          await page.waitForTimeout(800);
        }
        await page.screenshot({ path: `${OUT}/${place.name}-${theme}-${place.width}.png`, fullPage: place.width >= 768 });
      }
      const tiles = await page.getByTestId("step-card").count();
      const layers = await page.getByTestId("key-text").count();
      found[place.name] = { tiles, layers, errors };
    }
    writeFileSync(`${OUT}/places.json`, `${JSON.stringify(found, null, 2)}\n`);
    for (const [name, { tiles, layers, errors }] of Object.entries(found)) {
      expect(errors, name).toEqual([]);
      if (tiles > 0) expect(layers, `${name}: a place with tiles draws the notepad layer`).toBeGreaterThan(0);
    }
  });

  test("a tile's menu opens from the keyboard, closes with Escape, and gives focus back", async ({ page }) => {
    await go(page, 1440, "shot=page&fluid=1");
    const trigger = page.locator('[data-testid="step-card"][data-node-id="b4"]').getByRole("button", { name: /options$/ }).first();
    await trigger.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("menuitem").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test("a step's window opens with Enter from 768 to 1023, closes with Escape, and gives focus back", async ({ page }) => {
    await go(page, 900, "shot=page&fluid=1");
    const tile = page.locator('[data-testid="step-card"][data-node-id="b4"]');
    await tile.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("full-prompt-window")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("full-prompt-window")).toHaveCount(0);
    await expect(tile).toBeFocused();
  });

  test("at 1024 and up, Enter on a step opens its window too, and Escape gives focus back", async ({ page }) => {
    await go(page, 1440, "shot=page&fluid=1");
    const tile = page.locator('[data-testid="step-card"][data-node-id="b4"]');
    await tile.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("full-prompt-window")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("full-prompt-window")).toHaveCount(0);
    await expect(tile).toBeFocused();
  });

  test("a titled box opens the notepad from the keyboard, Escape closes it, and focus goes back to the row", async ({ page }) => {
    await go(page, 1440, "shot=page&fluid=1");
    const row = page.locator('[data-testid="step-card"][data-node-id="b4"]').getByTestId("tile-box-rows").getByRole("button", { name: /What it built/ });
    await row.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("notepad")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("notepad")).toHaveCount(0);
    await expect(row).toBeFocused();
  });

  for (const width of [1440, 900, 390]) {
    test(`a session's name opens its window at ${width}, Escape closes it, and focus goes back to the name`, async ({ page }) => {
      await go(page, width, "shot=page&fluid=1");
      const name = page.getByTestId("session-open").first();
      const label = ((await name.textContent()) ?? "").replace(/\s+/g, " ").trim();
      const number = /^Session (\d+) ·/.exec(label)?.[1];
      expect(number, label).toBeTruthy();
      await name.focus();
      await page.keyboard.press("Enter");
      const window_ = page.getByRole("dialog", { name: new RegExp(`Session ${number}`) });
      await expect(window_).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(window_).toHaveCount(0);
      await expect(name).toBeFocused();
    });
  }

  test("the post group, a session and a part fold and unfold from the keyboard", async ({ page }) => {
    await go(page, 1440, "shot=page&fluid=1");
    const post = page.getByTestId("post-group-head");
    await post.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("build-thread")).toBeHidden();
    await expect(page.getByTestId("show-post")).toBeFocused();
    await page.keyboard.press("Space");
    await expect(post).toHaveAttribute("aria-expanded", "true");
    await expect(post).toBeFocused();

    const session = page.getByRole("button", { name: /^Collapse Session/ }).first();
    const name = (await session.getAttribute("aria-label")) ?? "";
    await session.focus();
    await page.keyboard.press("Enter");
    const expand = page.getByRole("button", { name: name.replace(/^Collapse/, "Expand") });
    await expect(expand).toHaveAttribute("aria-expanded", "false");
    await expect(expand).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name })).toHaveAttribute("aria-expanded", "true");

    const collapse = page.getByRole("button", { name: "Collapse Part 2" });
    await collapse.focus();
    await page.keyboard.press("Enter");
    const expandPart = page.getByRole("button", { name: "Expand Part 2" });
    await expect(expandPart).toHaveAttribute("aria-expanded", "false");
    await expect(expandPart).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Collapse Part 2" })).toBeFocused();
  });
});
