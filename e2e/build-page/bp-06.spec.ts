// BP-06: picking. What you need and the steps light each other. Films the states of desk-04 to desk-06 (a harness picked; its
// sessions and steps lit; a step picked) and phone-03 and phone-04 (a harness picked; its sessions lit) at four widths in both
// themes into design/audits/bp/bp-06/, beside design/reference/build-page/features/.
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { servePictures } from "./storage";
import { AMARA, COMMENTS, N, PRIYA, S, TOM, buildSessions, media, nodeTypes, nodes, posted } from "./build";

const OUT = "design/audits/bp/bp-06";
const WIDTHS = [
  { name: "1440", width: 1440, height: 900, phone: false },
  { name: "1180", width: 1180, height: 900, phone: false },
  { name: "900", width: 900, height: 900, phone: false },
  { name: "390", width: 390, height: 844, phone: true },
] as const;
const THEMES = ["light", "dark"] as const;

/** Puts an element near the top of the window, under the site's bar. */
const toTop = (page: Page, selector: string) =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel) as HTMLElement | null;
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 120, behavior: "instant" as ScrollBehavior });
  }, selector);

for (const size of WIDTHS) {
  for (const theme of THEMES) {
    test(`picking ${size.name} ${theme}`, async ({ browser }) => {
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
      const need = page.getByTestId("build-need");
      const row = (title: string) => need.getByTestId("need-row").filter({ hasText: title }).filter({ has: page.getByText(title, { exact: true }) });
      const head = (key: string) => page.locator(`[data-session-key="${key}"] [data-testid="session-head"]`);
      const ringOf = (locator: ReturnType<typeof head>) => locator.evaluate((el) => getComputedStyle(el).boxShadow);

      // desk-04, phone-03: Claude Code picked. Its row is pressed and lit; nothing opens.
      const claudeCode = row("Claude Code");
      await claudeCode.scrollIntoViewIfNeeded();
      await claudeCode.getByRole("button").click();
      await expect(claudeCode.getByRole("button")).toHaveAttribute("aria-pressed", "true");
      await expect(claudeCode).toHaveAttribute("data-lit", "true");
      await expect(page.getByTestId("build-live")).toHaveText("Claude Code: 8 steps in 2 sessions");
      await expect(page.getByTestId("step-card")).toHaveCount(0);
      if (size.phone) await toTop(page, '[data-testid="build-need"]');
      else await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior }));
      await page.waitForTimeout(300);
      await shot("4-pick-a-harness");

      // desk-05, phone-04: its sessions' heads lit while folded; open Session 3 and its steps are ringed.
      expect(await ringOf(head(S.engine))).toContain("inset");
      expect(await ringOf(head(S.rollout))).toContain("inset");
      expect(await ringOf(head(S.data))).not.toContain("inset");
      await toTop(page, `[data-session-key="${S.engine}"]`);
      await page.waitForTimeout(300);
      await shot("5-sessions-lit");
      await head(S.engine).getByTestId("session-facts").click();
      const card = page.locator(`[data-node-id="${N[9]}"]`);
      await expect(card).toBeVisible();
      expect(await card.evaluate((el) => getComputedStyle(el).boxShadow)).toMatch(/0px 0px 0px 2px/);
      await toTop(page, `[data-session-key="${S.engine}"]`);
      await page.waitForTimeout(300);
      await shot("5-steps-lit");

      // desk-06: a step picked lights every row it uses, and lets go of the row. Under 1024 the click opens the step's window: the
      // step stays picked behind it.
      await card.getByText("Write the engine from the rules table", { exact: true }).click();
      if (size.width < 1024) {
        await expect(page.getByRole("dialog")).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toHaveCount(0);
      }
      await expect(claudeCode.getByRole("button")).toHaveAttribute("aria-pressed", "false");
      await expect(claudeCode).toHaveAttribute("data-lit", "true");
      await expect(row("iht-rules-2026-27.md")).toHaveAttribute("data-lit", "true");
      await expect(row("Gemini")).not.toHaveAttribute("data-lit", "true");
      await expect(page.getByTestId("pick-light")).toHaveCount(0);
      if (size.width >= 1024) await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior }));
      else await toTop(page, '[data-testid="build-need"]');
      await page.waitForTimeout(300);
      await shot("6-pick-a-step");

      // Escape lets go.
      await page.keyboard.press("Escape");
      await expect(claudeCode).not.toHaveAttribute("data-lit", "true");

      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
