// BP-04: a step shown in full in place. Films Step 9 in full (state 3) and Expand all (state 4) at four widths in both themes into
// design/audits/bp/bp-04/, beside design/reference/build-page/{desktop,phone}/3-step-in-full.jpg and 4-expand-all.jpg.
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { servePictures } from "./storage";
import { AMARA, COMMENTS, N, PRIYA, TOM, buildSessions, media, nodeTypes, nodes, posted } from "./build";

const OUT = "design/audits/bp/bp-04";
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
    test(`step in full ${size.name} ${theme}`, async ({ browser }) => {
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

      // State 3: Session 3 open, Step 9 shown in full.
      await page.getByRole("button", { name: "Expand Session 3" }).click();
      const step = page.locator(`#step-${N[9]}`);
      await expect(step).toBeVisible();
      const button = step.locator(':scope > [data-testid="show-all"]');
      await expect(button).toHaveText("Show all");
      const short = (await step.boundingBox())?.height ?? 0;
      await button.click();
      await expect(button).toHaveText("Show less");
      await expect(button).toHaveAttribute("aria-expanded", "true");
      expect((await step.boundingBox())?.height ?? 0).toBeGreaterThan(short);
      const tall = await button.boundingBox();
      expect(Math.round(tall?.height ?? 0)).toBe(size.phone ? 36 : 28);
      // Show all never opens the window.
      await expect(page.getByRole("dialog")).toHaveCount(0);
      // On a computer the step's top under the bar; on a phone, where it is taller than the screen, its foot above the tab bar.
      await page.evaluate(
        ([id, phone]) => {
          const el = document.getElementById(id as string);
          if (!el) return;
          const box = el.getBoundingClientRect();
          const top = phone ? box.bottom + window.scrollY - window.innerHeight + 140 : box.top + window.scrollY - 160;
          window.scrollTo({ top, behavior: "instant" as ScrollBehavior });
        },
        [`step-${N[9]}`, size.phone] as const,
      );
      await page.waitForTimeout(300);
      await shot("3-step-in-full");

      // State 4: Expand all opens every step in full; Collapse all puts them back.
      await page.getByTestId("expand-all").click();
      await expect(page.getByTestId("expand-all")).toHaveText("Collapse all");
      const buttons = page.locator('[data-testid="step-card"] > [data-testid="show-all"]');
      const count = await buttons.count();
      expect(count).toBeGreaterThan(10);
      for (let at = 0; at < count; at += 1) await expect(buttons.nth(at)).toHaveText("Show less");
      await toTop(page, '[data-testid="steps-meta"]');
      await page.waitForTimeout(300);
      await shot("4-expand-all");
      await page.getByTestId("expand-all").click();
      await expect(page.getByTestId("step-card")).toHaveCount(0);
      await page.getByRole("button", { name: "Expand Session 3" }).click();
      await expect(step.locator(':scope > [data-testid="show-all"]')).toHaveText("Show all");

      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
