// BP-01: the head. Films the top of the page, the post hidden and the title folded at four widths in both themes into
// design/audits/bp/bp-01/, and checks that the breadcrumb clears the title at 1440 and 1180.
import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { servePictures } from "./storage";
import { AMARA, COMMENTS, PRIYA, TOM, buildSessions, media, nodeTypes, nodes, posted } from "./build";

const OUT = "design/audits/bp/bp-01";
const WIDTHS = [
  { name: "1440", width: 1440, height: 900, phone: false },
  { name: "1180", width: 1180, height: 900, phone: false },
  { name: "900", width: 900, height: 900, phone: false },
  { name: "390", width: 390, height: 844, phone: true },
] as const;
const THEMES = ["light", "dark"] as const;

for (const size of WIDTHS) {
  for (const theme of THEMES) {
    test(`head ${size.name} ${theme}`, async ({ browser }) => {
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

      // Title and post open by default, at every width, and nothing is kept.
      await expect(page.getByTestId("post-group-head")).toHaveAttribute("aria-expanded", "true");
      await expect(page.getByTestId("title-fold")).toHaveAttribute("aria-expanded", "true");
      await shot("1-title-and-post-open");

      // The breadcrumb clears the title (desktop only: a phone has the top bar).
      if (!size.phone) {
        const crumb = await page.locator('[data-slot="breadcrumb"]').first().boundingBox();
        const title = await page.locator("h1").first().boundingBox();
        expect(crumb && title).toBeTruthy();
        expect(title!.y).toBeGreaterThanOrEqual(crumb!.y + crumb!.height);
        const side = await page.getByTestId("build-side-column").locator("xpath=.//*[normalize-space()][1]").first().boundingBox();
        if (side && size.width >= 1024) expect(Math.abs(side.y - title!.y)).toBeLessThan(24);
      }

      // The post hides whole, and Show post stands in the build's head to bring it back.
      await page.getByTestId("post-group-head").click();
      await page.waitForTimeout(400);
      await expect(page.getByTestId("build-thread")).toBeHidden();
      await expect(page.getByTestId("show-post")).toHaveAttribute("aria-expanded", "false");
      await shot("2-post-folded");

      await page.getByTestId("title-fold").click();
      await page.waitForTimeout(300);
      await expect(page.getByTestId("title-fold")).toHaveAttribute("aria-expanded", "false");
      await expect(page.getByTestId("build-title-body")).toBeHidden();
      await expect(page.getByTestId("build-action-dock")).toBeVisible();
      await shot("3-title-folded");

      // A fold, and a hidden post, last for this visit: a reload opens both again, and nothing was written.
      await page.reload({ waitUntil: "load" });
      await page.waitForSelector('[data-testid="title-fold"]', { timeout: 60_000 });
      await expect(page.getByTestId("title-fold")).toHaveAttribute("aria-expanded", "true");
      await expect(page.getByTestId("post-group-head")).toHaveAttribute("aria-expanded", "true");
      const kept = await page.evaluate(() => Object.keys(window.localStorage).filter((key) => key.includes("post-fold") || key.includes("title-fold")));
      expect(kept).toEqual([]);

      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
