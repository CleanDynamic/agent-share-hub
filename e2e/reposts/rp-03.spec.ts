// RP-03: plain reposts on the site itself, on the sample community (shared.ts): from the feed and back, by pointer, touch and keyboard, over
// the step viewer, on a profile, signed out, and refused. Its pictures go to design/audits/rp/rp-03/.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { DESKTOP, SIZES, noSideways, openCommunity, openFollowing, said, sizeOf, words } from "./shared";
import { readSample } from "./sample";

const OUT = "design/audits/rp/rp-03";
const arrows = (within: Page | Locator) => within.locator('[data-engagement-action="repost"]');
const window_ = (page: Page) => page.getByTestId("repost-window");
const send = (page: Page) => window_(page).locator("[data-repost-send]");
/** The first card on Following: the calculator, which Tom, Lee and Ana reposted. */
const first = (page: Page) => arrows(page).first();

test.describe("reposting from the feed", () => {
  for (const size of SIZES) {
    test(`repost, undo and repost again, ${size.name}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const { ctx, page, sample, errors } = await openCommunity(browser, size);
      const { CALCULATOR_ID, KIT } = await readSample();
      const mine = () => sample.tables.reposts.filter((row) => row.user_id === KIT.id && row.target_key === `build:${CALCULATOR_ID}`);
      const press = (what: Locator) => (size.phone ? what.tap() : what.click());
      await openFollowing(page);
      const cards = await page.getByTestId("repost-line").count();

      await expect(first(page)).toHaveAccessibleName("Repost, 7 reposts");
      await press(first(page));
      await expect(window_(page)).toBeVisible();
      await expect(window_(page).getByTestId("original-build")).toContainText("Amara Bennett");
      await noSideways(page);
      await press(send(page));
      await expect(window_(page)).toHaveCount(0);
      await expect(first(page)).toHaveAccessibleName("Undo repost, 8 reposts");
      await expect(first(page)).toHaveAttribute("aria-pressed", "true");
      await said(page, "Reposted");
      expect(mine()).toHaveLength(1);
      const at = mine()[0].first_at;
      // Nothing is put in, and nothing moves, under the reader.
      expect(await page.getByTestId("repost-line").count()).toBe(cards);
      await expect(page.getByTestId("repost-line").first()).toContainText("Tom Okafor and 2 others reposted");

      await press(page.getByRole("button", { name: "Undo", exact: true }));
      await expect(first(page)).toHaveAccessibleName("Repost, 7 reposts");
      await said(page, "Repost undone.");
      expect(mine()[0].undone_at).not.toBeNull();

      await press(first(page));
      await press(send(page));
      await expect(first(page)).toHaveAccessibleName("Undo repost, 8 reposts");
      await expect.poll(() => mine()[0].undone_at).toBeNull();
      expect(mine()).toHaveLength(1);
      expect(mine()[0].first_at).toBe(at);

      // An active one takes it back with one press and no window.
      await press(first(page));
      await expect(first(page)).toHaveAccessibleName("Repost, 7 reposts");
      await expect(window_(page)).toHaveCount(0);

      // The reader's own line, once they look again.
      await press(first(page));
      await press(send(page));
      await expect.poll(() => mine()[0].undone_at).toBeNull();
      await openFollowing(page);
      await expect(page.getByTestId("repost-line").first()).toContainText("You and 3 others reposted");
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }

  test("by keyboard, with the focus back on the button", async ({ browser }) => {
    test.setTimeout(120_000);
    const { ctx, page, errors } = await openCommunity(browser, DESKTOP);
    await openFollowing(page);
    await first(page).focus();
    await page.keyboard.press("Enter");
    await expect(words(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(window_(page)).toHaveCount(0);
    await expect(first(page)).toBeFocused();

    // A reposted step can be passed on as its session or its build, from the keyboard.
    const step = page.getByTestId("reposted-piece").first();
    await arrows(step).focus();
    await page.keyboard.press("Enter");
    await expect(words(page)).toBeFocused();
    await send(page).focus();
    for (const control of ["repost-attach", "repost-who", "repost-what"]) {
      await page.keyboard.press("Shift+Tab");
      await expect(page.getByTestId(control)).toBeFocused();
    }
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitemradio", { name: /This step/ })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("repost-what")).toHaveAccessibleName("What to repost: This session");
    await expect(window_(page).getByTestId("original-session")).toContainText("Session 3");
    // Escape closes the menu first, and the window after it.
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitemradio", { name: /This session/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menuitemradio", { name: /This session/ })).toHaveCount(0);
    await expect(window_(page)).toBeVisible();
    await send(page).focus();
    await page.keyboard.press("Enter");
    await expect(window_(page)).toHaveCount(0);
    await expect(arrows(step)).toBeFocused();
    // The session was passed on, so the step's own arrows stay as they were.
    await expect(arrows(step)).toHaveAttribute("aria-pressed", "false");

    // The names open and close, and each is a link.
    const line = page.getByTestId("repost-line").first();
    await line.getByRole("button").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("repost-people").getByRole("link").first()).toBeVisible();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/profile\/tom/);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test("a refusal puts it back and says why in the window", async ({ browser }) => {
    const { ctx, page, sample } = await openCommunity(browser, DESKTOP);
    await openFollowing(page);
    sample.rpcs.toggle_repost = () => {
      throw Object.assign(new Error("That work is not posted, so it can't be reposted."), { code: "P0001" });
    };
    await first(page).click();
    await send(page).click();
    await expect(page.getByTestId("repost-notice")).toHaveText("That work is not posted, so it can't be reposted.");
    await page.keyboard.press("Escape");
    await expect(first(page)).toHaveAccessibleName("Repost, 7 reposts");
    await ctx.close();
  });

  test("Everyone holds no plain repost", async ({ browser }) => {
    const { ctx, page } = await openCommunity(browser, DESKTOP);
    await page.goto("/?tab=everyone", { waitUntil: "load" });
    await expect(first(page)).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId("repost-line")).toHaveCount(0);
    await expect(page.getByTestId("reposted-piece")).toHaveCount(0);
    await ctx.close();
  });

  test("signed out: signing in comes back to the same window", async ({ browser }) => {
    test.setTimeout(120_000);
    const { signIn } = await import("../pagestate/network");
    const { ctx, page, sample } = await openCommunity(browser, DESKTOP, { reader: null });
    await page.goto("/", { waitUntil: "load" });
    await first(page).click({ timeout: 60_000 });
    await expect(send(page)).toHaveText("Sign in to repost");
    const preview = window_(page).locator("[data-window-preview]");
    // The step is read from its build, and its counts after it: what is compared is the card once both are in.
    await expect(preview).toContainText("Made src/engine/iht.ts4318");
    const shown = await preview.textContent();
    await send(page).click();
    await expect(page).toHaveURL(/redirect=/);
    expect(sample.tables.reposts.some((row) => row.user_id === "")).toBe(false);
    await signIn(page);
    await page.goto(new URL(page.url()).searchParams.get("redirect") ?? "/", { waitUntil: "load" });
    await expect(window_(page)).toBeVisible({ timeout: 60_000 });
    await expect(send(page)).toHaveText("Repost");
    await expect(preview).toHaveText(shown ?? "");
    await ctx.close();
  });
});

test.describe("over the step viewer", () => {
  for (const size of SIZES) {
    test(`the window stands over it and gives the step back, ${size.name}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const { ctx, page, errors } = await openCommunity(browser, size);
      await page.goto("/dev/kit/pages/reposts?shot=over&theme=dusk", { waitUntil: "load" });
      const tile = page.getByTestId("original-step");
      await expect(tile).toContainText("Engine matches 40 worked cases", { timeout: 60_000 });
      await tile.getByText("Engine matches 40 worked cases").click();
      const viewer = page.getByTestId("step-viewer");
      await expect(viewer).toBeVisible();
      const current = viewer.locator("[data-viewer-current]").first();
      const step = await current.getAttribute("data-viewer-current");
      const held = viewer.getByRole("button", { name: "Close" }).first();
      await held.focus();

      await page.evaluate(() => window.dispatchEvent(new Event("reposts:open")));
      await expect(window_(page)).toBeVisible();
      await expect(size.phone ? send(page) : words(page)).toBeFocused();
      // The step can't change underneath.
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(300);
      expect(await current.getAttribute("data-viewer-current")).toBe(step);
      const top = await page.evaluate(() => document.elementFromPoint(innerWidth / 2, 60)?.closest('[data-testid="repost-window"]') !== null);
      expect(top).toBe(true);
      await page.screenshot({ path: `${OUT}/over-viewer-${size.name}.jpg`, type: "jpeg", quality: 80 });
      await page.keyboard.press("Escape");
      await expect(window_(page)).toHaveCount(0);
      await expect(viewer).toBeVisible();
      await expect(held).toBeFocused();
      expect(await current.getAttribute("data-viewer-current")).toBe(step);

      await page.evaluate(() => window.dispatchEvent(new Event("reposts:open")));
      await send(page).click();
      await expect(window_(page)).toHaveCount(0);
      await said(page, "Reposted");
      await expect(viewer).toBeVisible();
      expect(await current.getAttribute("data-viewer-current")).toBe(step);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
});

test.describe("a profile", () => {
  for (const size of SIZES) {
    test(`Reposts is a filter, and All holds them, ${size.name}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const { ctx, page, errors } = await openCommunity(browser, size);
      await page.goto("/profile/tom?show=reposts", { waitUntil: "load" });
      await expect(page.getByTestId("repost-line").first()).toBeVisible({ timeout: 60_000 });
      await expect(page.getByTestId("repost-line")).toHaveText([/^Tom Okafor reposted · 6m$/, /^Tom Okafor reposted · 1h$/]);
      await expect(page.getByTestId("reposted-piece")).toHaveCount(1);
      await noSideways(page);
      await page.screenshot({ path: `${OUT}/profile-${size.name}.jpg`, type: "jpeg", quality: 80 });
      await page.goto("/profile/tom", { waitUntil: "load" });
      await expect(page.getByTestId("repost-line")).toHaveCount(2, { timeout: 60_000 });
      // Priya has none, so Priya's profile has no such filter.
      await page.goto("/profile/priya", { waitUntil: "load" });
      await expect(page.getByText("Priya Shah").first()).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(500);
      await expect(page.getByRole("button", { name: "Reposts", exact: true })).toHaveCount(0);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
});

/* The pictures: 01 (the lines, a reposted step), 06 (the window), 08 (a session in it), 09 (its menu), at every width and in both themes. */
for (const width of [1440, 1180, 900, 390]) {
  for (const theme of ["dusk", "noon"] as const) {
    test(`pictures at ${width}, ${theme}`, async ({ browser }) => {
      test.setTimeout(120_000);
      mkdirSync(OUT, { recursive: true });
      const size = sizeOf(width);
      const { REPOSTS, CALCULATOR_ID, SESSION, LEE, ago } = await readSample();
      const session = { ...REPOSTS[3], id: "s1", user_id: LEE.id, target_kind: "session" as const, node_id: null, session_key: SESSION.engine, target_key: `session:${CALCULATOR_ID}:${SESSION.engine}`, created_at: ago(20), first_at: ago(20) };
      const { ctx, page, errors } = await openCommunity(browser, size, { theme, scale: 2, start: { reposts: [...REPOSTS, session] } });
      const shot = (name: string) => page.screenshot({ path: `${OUT}/${width}-${theme}-${name}.jpg`, type: "jpeg", quality: 80 });
      await openFollowing(page);
      await page.waitForTimeout(700);
      await noSideways(page);
      await shot("feed");
      await page.getByTestId("repost-line").first().getByRole("button").click();
      await expect(page.getByTestId("repost-people")).toBeVisible();
      const card = page.locator('[data-testid="reposted-piece"][data-piece="session"]');
      await card.evaluate((node) => node.scrollIntoView({ block: "center" }));
      await expect(card.getByTestId("original-session")).toContainText("3 steps", { timeout: 30_000 });
      await page.waitForTimeout(400);
      await shot("session");
      await arrows(card).click();
      await expect(window_(page).getByTestId("original-session")).toBeVisible();
      await page.waitForTimeout(400);
      await noSideways(page);
      await shot("window-session");
      await page.keyboard.press("Escape");
      const step = page.locator('[data-testid="reposted-piece"][data-piece="step"]').first();
      await step.evaluate((node) => node.scrollIntoView({ block: "center" }));
      await page.waitForTimeout(400);
      await arrows(step).click();
      await expect(window_(page).getByTestId("original-step")).toBeVisible();
      await page.waitForTimeout(400);
      await shot("window-step");
      await page.getByTestId("repost-what").click();
      await page.waitForTimeout(300);
      await shot("window-what");
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
