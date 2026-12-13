// BP-07: the Map with Details beside it. Films desk-07 (a click on a Map tile fills Details) and desk-08 (a double click opens
// the step's window) at 1440 and 1180 in both themes, and the Map at 900 and 390 to show it unchanged (a click opens the
// window, as CS Decision 7 says), into design/audits/bp/bp-07/, beside design/reference/build-page/features/.
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { servePictures } from "./storage";
import { AMARA, COMMENTS, N, PRIYA, TOM, buildSessions, media, nodeTypes, nodes, posted } from "./build";

const OUT = "design/audits/bp/bp-07";
const WIDTHS = [
  { name: "1440", width: 1440, height: 900, phone: false },
  { name: "1180", width: 1180, height: 900, phone: false },
  { name: "900", width: 900, height: 900, phone: false },
  { name: "390", width: 390, height: 844, phone: true },
] as const;
const THEMES = ["light", "dark"] as const;

/** Puts an element near the top of the window, under the site's bar. */
const toTop = (page: Page, selector: string, gap = 120) =>
  page.evaluate(
    ([sel, by]) => {
      const el = document.querySelector(sel as string) as HTMLElement | null;
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - (by as number), behavior: "instant" as ScrollBehavior });
    },
    [selector, gap],
  );

for (const size of WIDTHS) {
  for (const theme of THEMES) {
    test(`map and details ${size.name} ${theme}`, async ({ browser }) => {
      test.setTimeout(180_000);
      mkdirSync(OUT, { recursive: true });
      const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, colorScheme: theme, isMobile: size.phone, hasTouch: size.phone, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      await page.addInitScript((choice) => window.localStorage.setItem("bg-theme", choice), theme === "dark" ? "dusk" : "noon");
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
      await installFakeDb(page, { node_types: nodeTypes, profiles: [AMARA, PRIYA, TOM], builds: [posted], build_nodes: nodes, build_sessions: buildSessions, build_media: media, build_comments: COMMENTS });
      await servePictures(page);
      await signIn(page);
      await page.goto(`/b2/${posted.slug}`, { waitUntil: "load" });
      await page.waitForSelector('[data-testid="build-title-block"], [data-testid="build-phone-head"]', { timeout: 60_000 });
      await page.waitForTimeout(1500);
      const shot = (state: string) => page.screenshot({ path: `${OUT}/${size.name}-${theme}-${state}.png` });
      const wide = size.width >= 1024;

      // The Map.
      if (size.phone) await page.getByRole("group", { name: "How to look at the build" }).getByText("Map", { exact: true }).click();
      else await page.getByRole("group", { name: "How to look at the build" }).getByRole("button", { name: "Map" }).click();
      await page.getByTestId("reader-map").waitFor({ timeout: 30_000 });
      await page.waitForTimeout(800);

      if (size.phone) {
        // 390: the stack, unchanged. A tap opens the step's sheet.
        await toTop(page, '[data-testid="reader-map"]', 160);
        await page.waitForTimeout(300);
        await shot("7-map");
        const tile = page.locator(`[data-testid="map-tile"][data-tile-id="${N[3]}"]`).first();
        await tile.scrollIntoViewIfNeeded();
        await tile.locator(`[data-node-id="${N[3]}"]`).first().click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await page.waitForTimeout(500);
        await shot("8-tap-opens");
      } else {
        const side = page.getByTestId("build-side-column");
        // Step 4, the prompt at the top of Session 2: in view when the Map's head is, so its ring shows.
        const picked = wide ? N[6] : N[3];
        const card = page.locator(`[data-testid="map-tile"][data-tile-id="${picked}"] [data-node-id="${picked}"]`);
        await expect(page.getByText(wide ? "Click a tile for its details, double-click to read it" : "Click a tile to read it", { exact: true })).toBeVisible();
        if (wide) {
          // desk-07: the side column is Details alone; a click fills it, rings the tile, and opens nothing.
          await expect(side).toHaveAttribute("aria-label", "Details");
          await expect(side.getByTestId("build-need")).toHaveCount(0);
          await card.click();
          await expect(page.getByRole("dialog")).toHaveCount(0);
          await expect(side.getByTestId("reader-details")).toHaveAttribute("data-step", picked);
          await expect(page.locator(`[data-testid="map-tile"][data-tile-id="${picked}"]`)).toHaveAttribute("data-selected", "true");
          await toTop(page, '[data-testid="steps-meta"]', 190);
          await page.waitForTimeout(400);
          // Details stays in view while the page scrolls past the Map.
          const top = await side.evaluate((el) => el.getBoundingClientRect().top);
          expect(top).toBeGreaterThanOrEqual(56);
          expect(top).toBeLessThan(200);
          await shot("7-click-details");
          // desk-08: a double click opens the step's window.
          await card.dblclick();
          await expect(page.getByRole("dialog")).toBeVisible();
          await page.waitForTimeout(500);
          await shot("8-double-click-opens");
          await page.keyboard.press("Escape");
          await expect(page.getByRole("dialog")).toHaveCount(0);
          // Back to the List: What you need returns.
          await page.getByRole("group", { name: "How to look at the build" }).getByRole("button", { name: "List" }).click();
          await expect(side).toHaveAttribute("aria-label", "What you need");
          await expect(side.getByTestId("build-need")).toBeVisible();
        } else {
          // 900: the Map as it was. A click opens the step's window.
          await toTop(page, '[data-testid="steps-meta"]', 120);
          await page.waitForTimeout(300);
          await shot("7-map");
          await card.click();
          await expect(page.getByRole("dialog")).toBeVisible();
          await page.waitForTimeout(500);
          await shot("8-click-opens");
        }
      }

      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
