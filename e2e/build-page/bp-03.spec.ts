// BP-03: every session one row, folded by default. Films the sessions folded (state 1), Session 3 open (state 2) and Expand all
// (state 4) at four widths in both themes into design/audits/bp/bp-03/, beside design/reference/build-page/{desktop,phone}/.
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { servePictures } from "./storage";
import { AMARA, COMMENTS, PRIYA, TOM, buildSessions, media, nodeTypes, nodes, posted } from "./build";

const OUT = "design/audits/bp/bp-03";
const WIDTHS = [
  { name: "1440", width: 1440, height: 900, phone: false },
  { name: "1180", width: 1180, height: 900, phone: false },
  { name: "900", width: 900, height: 900, phone: false },
  { name: "390", width: 390, height: 844, phone: true },
] as const;
const THEMES = ["light", "dark"] as const;

/** Puts an element near the top of the window, under the site's bar. */
const toTop = (page: Page, selector: string, nth = 0) =>
  page.evaluate(
    ([sel, at]) => {
      const el = document.querySelectorAll(sel)[at as number] as HTMLElement | undefined;
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 120, behavior: "instant" as ScrollBehavior });
    },
    [selector, nth] as const,
  );

for (const size of WIDTHS) {
  for (const theme of THEMES) {
    test(`sessions folded ${size.name} ${theme}`, async ({ browser }) => {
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

      // State 1: every session one row, folded.
      const heads = page.getByTestId("session-head");
      await expect(heads.first()).toBeVisible();
      const count = await heads.count();
      expect(count).toBe(8);
      for (let at = 0; at < count; at += 1) await expect(heads.nth(at)).toHaveAttribute("data-collapsed", "true");
      await expect(page.getByTestId("step-card")).toHaveCount(0);
      const box = await heads.first().boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(size.phone ? 76 : 80);
      await expect(page.getByTestId("expand-all")).toHaveText("Expand all");
      await toTop(page, '[data-testid="steps-meta"]');
      await page.waitForTimeout(300);
      await shot("1-sessions-folded");

      // State 2: Session 3 open, from a click on its row's own space.
      const third = heads.nth(2);
      await third.getByTestId("session-facts").click();
      await expect(third).not.toHaveAttribute("data-collapsed", "true");
      await expect(page.getByTestId("step-card").first()).toBeVisible();
      await toTop(page, '[data-testid="session-head"]', 2);
      await page.waitForTimeout(300);
      await shot("2-session-open");

      // State 4: Expand all, then Collapse all.
      await page.getByTestId("expand-all").click();
      await expect(page.getByTestId("expand-all")).toHaveText("Collapse all");
      for (let at = 0; at < count; at += 1) await expect(heads.nth(at)).not.toHaveAttribute("data-collapsed", "true");
      await toTop(page, '[data-testid="steps-meta"]');
      await page.waitForTimeout(300);
      await shot("4-expand-all");
      await page.getByTestId("expand-all").click();
      await expect(page.getByTestId("step-card")).toHaveCount(0);

      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
