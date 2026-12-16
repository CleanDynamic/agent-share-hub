// CM-01: nothing ranks. The post page and a space, drawn from the CM-00 world at 1440 and 390: no Dislike, no Rate, no member count,
// no space count, no busy spaces, no Most replied. The world stores the old settings on purpose (a space with `most_replied` and
// both reactions switched on): the code must ignore them.

import { expect, test } from "@playwright/test";

import { installWorld } from "../tier3/support/openbuildsWorld";
import { obWorld } from "./support/world";

const SIZES = [
  { name: "1440", width: 1440, height: 1000 },
  { name: "390", width: 390, height: 844 },
];

for (const size of SIZES) {
  test.describe(`at ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    const settle = async (page: import("@playwright/test").Page) => {
      await page.waitForLoadState("networkidle").catch(() => undefined);
      await page.waitForTimeout(800);
    };
    const bodyText = async (page: import("@playwright/test").Page) => (await page.locator("body").innerText()).replace(/\s+/g, " ");

    test("the post page has no Dislike, no Rate and no member count", async ({ page }) => {
      await installWorld(page, obWorld(), { signedIn: true });
      await page.goto("/openbuilds/topics/p1");
      await expect(page.getByText("My Lovable app").first()).toBeVisible({ timeout: 30_000 });
      await settle(page);
      await expect(page.getByRole("button", { name: /^Dislike/ })).toHaveCount(0);
      await expect(page.getByRole("button", { name: /^Rate/ })).toHaveCount(0);
      const text = await bodyText(page);
      expect(text).not.toMatch(/\b\d+ members?\b/);
      expect(text).not.toMatch(/\bDislike\b/);
      expect(text).not.toMatch(/\bRate\b/);
    });

    test("a space stored as most replied lists newest first and shows no member count", async ({ page }) => {
      await installWorld(page, obWorld(), { signedIn: true });
      await page.goto("/openbuilds/spaces/apps-and-coding");
      await expect(page.getByRole("heading", { level: 1, name: "Apps and coding" })).toBeVisible({ timeout: 30_000 });
      await settle(page);
      const text = await bodyText(page);
      expect(text).not.toMatch(/Most replied/);
      expect(text).not.toMatch(/Pinned first/);
      expect(text).not.toMatch(/\b\d+ members?\b/);
      expect(text).toMatch(/Newest first, by when posted/);
    });

    test("the feed has no space count and no busy spaces", async ({ page }) => {
      await installWorld(page, obWorld(), { signedIn: true });
      await page.goto("/openbuilds");
      await expect(page.getByText("My Lovable app").first()).toBeVisible({ timeout: 30_000 });
      await settle(page);
      const text = await bodyText(page);
      expect(text).not.toMatch(/\b\d+ spaces?\b/);
      expect(text).not.toMatch(/Most new posts this week/);
      expect(text).not.toMatch(/\b\d+ members?\b/);
    });
  });
}
