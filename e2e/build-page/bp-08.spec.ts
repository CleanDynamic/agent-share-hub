// BP-08 Part 5: every state of design/reference/build-page/ filmed again, at 1440 and 390 in both themes, into
// design/audits/bp/bp-08/, for design/audits/bp/final.md. The names match the artefact's: `desktop/` and `phone/` states keep their
// number, `features/` states keep theirs (desk-02 ... desk-09, phone-02 ... phone-04).
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { servePictures } from "./storage";
import { AMARA, COMMENTS, N, PRIYA, S, TOM, buildSessions, media, nodeTypes, nodes, posted } from "./build";

const OUT = "design/audits/bp/bp-08";
const WIDTHS = [
  { name: "1440", width: 1440, height: 900, phone: false },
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
const toStart = (page: Page) => page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior }));

for (const size of WIDTHS) {
  for (const theme of THEMES) {
    test(`final ${size.name} ${theme}`, async ({ browser }) => {
      test.setTimeout(240_000);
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
      await page.getByTestId("expand-all").waitFor({ timeout: 60_000 });
      await page.waitForTimeout(1500);
      const shot = async (state: string) => {
        await page.waitForTimeout(350);
        await page.screenshot({ path: `${OUT}/${size.name}-${theme}-${state}.png` });
      };
      const need = page.getByTestId("build-need");
      const row = (title: string) => need.getByTestId("need-row").filter({ has: page.getByText(title, { exact: true }) });
      const prefix = size.phone ? "phone" : "desk";

      // 0, and desk-01 / phone-01: the top, the title and the post open.
      await toStart(page);
      await shot("0-top");

      // desk-02, desk-03 (desktop) and phone-02 (both folded; since then the post hides whole, and Show post brings it back).
      if (size.phone) {
        await page.getByTestId("title-fold").click();
        await page.getByTestId("post-group-head").click();
        await toStart(page);
        await expect(page.getByTestId("build-thread")).toBeHidden();
        await shot("phone-02-title-and-post-folded");
        await page.getByTestId("title-fold").click();
        await page.getByTestId("show-post").click();
      } else {
        await page.getByTestId("post-group-head").click();
        await toStart(page);
        await expect(page.getByTestId("build-thread")).toBeHidden();
        await shot("desk-02-post-folded");
        // As the artefact's walk: the title folds with the post still hidden.
        await page.getByTestId("title-fold").click();
        await toStart(page);
        await shot("desk-03-title-folded");
        await page.getByTestId("title-fold").click();
        await page.getByTestId("show-post").click();
      }
      await expect(page.getByTestId("post-group-head")).toHaveAttribute("aria-expanded", "true");

      // 1: every session folded.
      await toTop(page, '[data-testid="steps-meta"]');
      await shot("1-sessions-folded");

      // 2: Session 3 open.
      await page.getByRole("button", { name: "Expand Session 3" }).click();
      await toTop(page, `[data-session-key="${S.engine}"]`, size.phone ? 70 : 100);
      await shot("2-session-open");

      // 3: Step 9 in full.
      const step9 = page.locator(`#step-${N[9]}`);
      await step9.locator(':scope > [data-testid="show-all"]').click();
      await toTop(page, `#step-${N[9]}`, size.phone ? 70 : 120);
      await shot("3-step-in-full");

      // 4: Expand all, then Collapse all.
      await page.getByTestId("expand-all").click();
      await expect(page.getByTestId("expand-all")).toHaveText("Collapse all");
      await toTop(page, '[data-testid="steps-meta"]');
      await shot("4-expand-all");
      await page.getByTestId("expand-all").click();
      await expect(page.getByTestId("expand-all")).toHaveText("Expand all");

      // What you need, the whole panel.
      // A clip of the whole page, so the site's bar, which stays at the top of the window, is not drawn over the panel.
      await toStart(page);
      await page.waitForTimeout(300);
      const box = await need.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return { x: rect.left + window.scrollX, y: rect.top + window.scrollY, width: rect.width, height: rect.height };
      });
      await page.screenshot({ path: `${OUT}/${size.name}-${theme}-what-you-need.png`, fullPage: true, clip: box });

      // desk-04 / phone-03: a harness picked.
      const claudeCode = row("Claude Code");
      await claudeCode.scrollIntoViewIfNeeded();
      await claudeCode.getByRole("button").click();
      await expect(claudeCode.getByRole("button")).toHaveAttribute("aria-pressed", "true");
      if (size.phone) await claudeCode.evaluate((el) => el.scrollIntoView({ block: "center" }));
      else await toStart(page);
      await shot(`${prefix}-${size.phone ? "03" : "04"}-pick-a-harness`);

      // desk-05 / phone-04: its sessions lit (and, on desktop, Session 3 open with its steps ringed).
      if (!size.phone) await page.getByRole("button", { name: "Expand Session 3" }).click();
      await toTop(page, `[data-session-key="${S.engine}"]`, size.phone ? 70 : 100);
      await shot(size.phone ? "phone-04-its-sessions-lit" : "desk-05-its-sessions-and-steps-lit");

      if (!size.phone) {
        // desk-06: a step picked.
        await step9.getByText("Write the engine from the rules table", { exact: true }).click();
        await expect(claudeCode).toHaveAttribute("data-lit", "true");
        await toStart(page);
        await shot("desk-06-pick-a-step");
        await page.keyboard.press("Escape");

        // desk-07, desk-08: the Map with Details.
        await page.getByRole("group", { name: "How to look at the build" }).getByRole("button", { name: "Map" }).click();
        await page.locator("[data-moment-map]").waitFor({ timeout: 30_000 });
        const card = page.locator(`[data-tile-wrap="${N[6]}"] [data-node-id="${N[6]}"]`);
        await card.click();
        await expect(page.getByTestId("build-side-column").getByTestId("reader-details")).toHaveAttribute("data-step", N[6]);
        await toTop(page, '[data-testid="steps-meta"]', 190);
        await shot("desk-07-map-click-details");
        await card.dblclick();
        await expect(page.getByRole("dialog")).toBeVisible();
        await shot("desk-08-map-double-click-opens");
        await page.keyboard.press("Escape");
        await page.getByRole("group", { name: "How to look at the build" }).getByRole("button", { name: "List" }).click();

        // desk-09: the comments at the foot.
        await toTop(page, "#comments", 100);
        await shot("desk-09-comments");
      }

      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
