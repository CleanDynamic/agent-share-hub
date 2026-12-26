// RP-07: a whole session in the viewer, on the site itself: the ways in and out, moving about, what a pull at either end does, long
// sessions, a slow connection, and how it is read aloud. `longBuild.ts` has the sessions of 1, 3 and 80 steps.
import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

import { LONG, longBuild } from "./longBuild";
import { readSample } from "./sample";
import { SCENES, allDrawn, openSession, session, sessionFromMenu, sessionScroll, toEnd } from "./scenes";
import { DESKTOP, PHONE, SIZES, noSideways, openCommunity, openFollowing, sizeOf, type Size } from "./shared";

const OUT = "design/audits/rp/rp-07";
const reading = (page: Page) => page.getByTestId("session-reading");
const list = (page: Page) => page.getByRole("dialog", { name: "Steps in this session" });
const step = (page: Page, number: number) => sessionScroll(page).getByRole("region", { name: new RegExp(`^Step ${number},`) });
const scrollTop = (page: Page) => sessionScroll(page).evaluate((node) => node.scrollTop);
/** How far under the top of the scroll a step starts. */
const under = (one: Locator) => one.evaluate((node) => Math.round(node.getBoundingClientRect().top - node.closest("[data-session-scroll]")!.getBoundingClientRect().top));

async function openLong(browser: Browser, size: Size, options: Parameters<typeof openCommunity>[2] = {}) {
  const { AMARA, BUILDS, NODES, REPOSTS_SEED } = await readSample();
  const long = longBuild((AMARA as { id: string }).id);
  const seed = { builds: [...BUILDS, long.build], build_nodes: [...NODES, ...long.nodes], build_media: [...(REPOSTS_SEED.build_media ?? []), ...long.media], build_sessions: [...(REPOSTS_SEED.build_sessions ?? []), ...long.sessions] };
  return openCommunity(browser, size, { ...options, seed: seed as never });
}

/** A hard pull with one finger, `by` down (positive) or up (negative), and off the glass at speed. */
async function pull(page: Page, by: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const x = 60;
  const from = by > 0 ? 200 : 680;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: from }] });
  for (let at = 1; at <= 10; at += 1) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: from + (by * at) / 10 }] });
    await page.waitForTimeout(12);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  // Until it has come to rest.
  let was = -1;
  await expect.poll(async () => { const now = await scrollTop(page); const still = now === was; was = now; return still; }, { intervals: [200] }).toBe(true);
  await cdp.detach();
}

test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

for (const size of SIZES) {
  test.describe(size.name, () => {
    test("opens from the session's menu, reads aloud as a dialog of steps, and closes back to the menu", async ({ browser }) => {
      test.setTimeout(120_000);
      const { ctx, page, errors } = await openCommunity(browser, size);
      await openSession(page, size);
      const dialog = page.getByRole("dialog", { name: "Session 3, The engine" });
      await expect(dialog).toBeVisible();
      await expect(sessionScroll(page)).toMatchAriaSnapshot(`
        - heading "The engine" [level=2]
        - region "Step 4, Write the engine from the rules table"
        - region "Step 5, Engine matches 40 worked cases"
        - region "Step 6, Property tests for the taper"
      `);
      await expect(page.getByTestId("session-bar")).toContainText("Session 3 of 8");
      await expect(reading(page)).toHaveText("Step 4 · 1 of 3");
      // Nothing to unfold: every step is open, and the page behind can't be reached.
      await expect(sessionScroll(page).getByRole("button", { name: /^(Expand|Show more)/ })).toHaveCount(0);
      await expect(page).toHaveURL(/\/b2\/iht-desk-calculator$/);
      await page.keyboard.press("Escape");
      await expect(session(page)).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Session 3 options" })).toBeFocused();
      expect(errors).toEqual([]);
      await ctx.close();
    });

    test("opens from a post: the session's title at its top, a step's title at that step", async ({ browser }) => {
      test.setTimeout(120_000);
      const { ctx, page, errors } = await openCommunity(browser, size);
      await openFollowing(page);
      const tile = page.getByTestId("original-session").filter({ hasText: "The engine" }).first();
      await tile.evaluate((node) => node.scrollIntoView({ block: "center" }));
      const title = tile.getByRole("button", { name: "The engine" }).or(tile.getByRole("button", { name: "Session 3", exact: true })).first();
      await title.click();
      await expect(page.getByRole("dialog", { name: "Session 3, The engine" })).toBeVisible({ timeout: 30_000 });
      await expect(reading(page)).toHaveText("Step 4 · 1 of 3");
      await expect(page).toHaveURL(/tab=following/);
      await page.goBack();
      await expect(session(page)).toHaveCount(0);
      await expect(page).toHaveURL(/tab=following/);
      await expect(title).toBeFocused();
      await tile.getByRole("button", { name: /Engine matches 40 worked cases/ }).click();
      await expect(session(page)).toBeVisible();
      await allDrawn(page);
      await expect(reading(page)).toHaveText("Step 5 · 2 of 3");
      // At its top, or as near as the end of the session lets it.
      const left = await sessionScroll(page).evaluate((node) => node.scrollHeight - node.clientHeight - node.scrollTop);
      expect(left < 2 || (await under(step(page, 5))) <= 24).toBe(true);
      await page.getByTestId("session-bar").getByRole("button", { name: "Close" }).click();
      await expect(session(page)).toHaveCount(0);
      expect(errors).toEqual([]);
      await ctx.close();
    });

    test("an address with #session- opens the build page there, as it did", async ({ browser }) => {
      test.setTimeout(90_000);
      const { ctx, page } = await openCommunity(browser, size);
      const key = (await readSample()).SESSION.engine;
      await page.goto(`/b2/iht-desk-calculator#session-${key}`, { waitUntil: "load" });
      await expect(page.locator(`[data-session-key="${key}"]`).first()).toBeInViewport({ timeout: 60_000 });
      await expect(session(page)).toHaveCount(0);
      await ctx.close();
    });

    test("Next starts at the top, Previous returns to the same line, and the last one ends in Result", async ({ browser }) => {
      test.setTimeout(120_000);
      const { ctx, page, errors } = await openCommunity(browser, size);
      await openSession(page, size);
      const bar = page.getByTestId("session-bar");
      await sessionScroll(page).evaluate((node) => (node.scrollTop = 500));
      const was = [await scrollTop(page), await reading(page).textContent()];
      expect(was[0]).toBeGreaterThan(300);
      await bar.getByRole("button", { name: "Next session" }).click();
      await expect(bar).toContainText("Session 4 of 8");
      await expect(reading(page)).toContainText("1 of");
      expect(await scrollTop(page)).toBe(0);
      await allDrawn(page);
      await bar.getByRole("button", { name: "Previous session" }).click();
      await expect(bar).toContainText("Session 3 of 8");
      await allDrawn(page);
      expect([await scrollTop(page), await reading(page).textContent()]).toEqual(was);
      for (let at = 4; at <= 8; at += 1) {
        await toEnd(page);
        await page.getByTestId("session-end").getByRole("button", { name: "Next session" }).click();
        await expect(bar).toContainText(`Session ${at} of 8`);
        await allDrawn(page);
      }
      await toEnd(page);
      const end = page.getByTestId("session-end");
      await expect(end.getByRole("button", { name: "Next session" })).toHaveCount(0);
      await end.getByRole("button", { name: "Result" }).click();
      await expect(page.getByTestId("step-viewer")).toBeVisible();
      await page.goBack();
      await expect(page.getByTestId("step-viewer")).toHaveCount(0);
      await expect(session(page)).toBeVisible();
      await expect(end.getByRole("button", { name: "Result" })).toBeFocused();
      await page.goBack();
      await expect(session(page)).toHaveCount(0);
      await expect(page).toHaveURL(/\/b2\/iht-desk-calculator$/);
      expect(errors).toEqual([]);
      await ctx.close();
    });

    test("eighty steps: search, choose one, and it jumps there with less motion asked for", async ({ browser }) => {
      test.setTimeout(150_000);
      const { ctx, page, errors } = await openLong(browser, size);
      await openSession(page, size, { slug: LONG.slug });
      await expect(reading(page)).toHaveText("Step 5 · 1 of 80");
      await reading(page).click();
      const search = list(page).getByRole("searchbox");
      await expect(search).toBeVisible();
      await expect(list(page).locator('[aria-current="step"]')).toContainText("Read the meter's log, meter 1");
      await search.fill("engineer, meter 12");
      await expect(list(page).getByRole("button", { name: /meter/ })).toHaveCount(1);
      // Escape closes the list, and only the list.
      await page.keyboard.press("Escape");
      await expect(list(page)).toHaveCount(0);
      await expect(session(page)).toBeVisible();
      await reading(page).click();
      await search.fill("64");
      const from = await scrollTop(page);
      await page.evaluate(() => {
        const node = document.querySelector("[data-session-scroll]")!;
        const seen: number[] = [];
        (window as unknown as { seen: number[] }).seen = seen;
        const look = () => (seen.push(node.scrollTop), seen.length < 40 && requestAnimationFrame(look));
        requestAnimationFrame(look);
      });
      await list(page).getByRole("button", { name: /^Step 64,/ }).click();
      await expect(reading(page)).toHaveText("Step 64 · 60 of 80");
      await page.waitForTimeout(900);
      const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
      const to = await scrollTop(page);
      expect(seen.filter((top) => Math.abs(top - from) > 2 && Math.abs(top - to) > 2), "nowhere between the two").toEqual([]);
      expect(await under(step(page, 64))).toBeLessThanOrEqual(24);
      await expect(step(page, 64)).toBeFocused();
      // The very end is the last step, however short it is.
      await toEnd(page);
      await expect(reading(page)).toHaveText("Step 84 · 80 of 80");
      expect(errors).toEqual([]);
      await ctx.close();
    });

    test("5,000 lines are folded, wide lines scroll inside themselves, and Show all opens them", async ({ browser }) => {
      test.setTimeout(120_000);
      const { ctx, page, errors } = await openLong(browser, size);
      await openSession(page, size, { slug: LONG.slug, number: 2 });
      const printed = page.getByTestId("command-output-whole");
      await expect(printed.getByTestId("long-lines-folded")).toHaveText("4,940 lines folded here");
      const code = page.getByTestId("code-whole");
      await expect(code.getByTestId("long-lines-folded")).toHaveText("200 lines folded here");
      const lines = code.getByRole("region");
      const [wide, room] = await lines.evaluate((node) => [node.scrollWidth, node.clientWidth]);
      expect(wide).toBeGreaterThan(room);
      await noSideways(page);
      expect(await sessionScroll(page).evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
      const showAll = printed.getByRole("button", { name: "Show all" });
      await showAll.evaluate((node) => node.scrollIntoView({ block: "center" }));
      await page.waitForTimeout(200);
      const above = await under(step(page, 2));
      await showAll.click();
      await expect(printed).toContainText("reading 2500");
      expect(await under(step(page, 2)), "the lines open under the ones being read").toBe(above);
      expect(errors).toEqual([]);
      await ctx.close();
    });

    test("one step with six pictures: a session of one, whose pictures hold their space", async ({ browser }) => {
      test.setTimeout(120_000);
      const { ctx, page, errors } = await openLong(browser, size);
      let held: (() => void)[] | null = [];
      await page.route(/\/storage\/v1\/object\/sign\/.*\.jpg\?/, async (route) => {
        if (held) await new Promise<void>((go) => held!.push(go));
        await route.fallback();
      });
      await openSession(page, size, { slug: LONG.slug, number: 1 });
      await expect(reading(page)).toHaveText("Step 1 · 1 of 1");
      const only = step(page, 1);
      const before = await only.evaluate((node) => node.getBoundingClientRect().height);
      await page.screenshot({ path: `${OUT}/${size.width}-dusk-six-pictures-waiting.jpg`, type: "jpeg", quality: 80 });
      const waiting = held;
      held = null;
      waiting.forEach((go) => go());
      await expect.poll(() => only.locator("img").evaluateAll((all) => all.filter((img) => (img as HTMLImageElement).naturalWidth > 0).length), { timeout: 20_000 }).toBeGreaterThanOrEqual(6);
      expect(await only.evaluate((node) => node.getBoundingClientRect().height)).toBe(before);
      await page.screenshot({ path: `${OUT}/${size.width}-dusk-six-pictures.jpg`, type: "jpeg", quality: 80 });
      expect(errors).toEqual([]);
      await ctx.close();
    });
  });
}

test("a hard pull at either end on a phone does nothing, and scrolling only scrolls", async ({ browser }) => {
  test.setTimeout(120_000);
  const { ctx, page, errors } = await openCommunity(browser, PHONE);
  await openSession(page, PHONE);
  const bar = page.getByTestId("session-bar");
  await pull(page, 560);
  await pull(page, 560);
  expect(await scrollTop(page)).toBe(0);
  await expect(session(page)).toBeVisible();
  await expect(bar).toContainText("Session 3 of 8");
  await expect(reading(page)).toHaveText("Step 4 · 1 of 3");
  await pull(page, -400);
  expect(await scrollTop(page)).toBeGreaterThan(200);
  await toEnd(page);
  const end = await scrollTop(page);
  await pull(page, -500);
  await pull(page, -500);
  expect(await scrollTop(page)).toBe(end);
  await expect(bar).toContainText("Session 3 of 8");
  await expect(reading(page)).toHaveText("Step 6 · 3 of 3");
  await expect(page).toHaveURL(/\/b2\/iht-desk-calculator$/);
  await page.goBack();
  await expect(session(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/b2\/iht-desk-calculator$/);
  expect(errors).toEqual([]);
  await ctx.close();
});

test("Back closes the list, then the session, and never leaves the page", async ({ browser }) => {
  test.setTimeout(120_000);
  const { ctx, page } = await openCommunity(browser, PHONE);
  await openSession(page, PHONE);
  await reading(page).click();
  await expect(list(page)).toBeVisible();
  await page.goBack();
  await expect(list(page)).toHaveCount(0);
  await expect(session(page)).toBeVisible();
  await page.getByTestId("session-foot").getByRole("button", { name: /^Comment on Session 3/ }).click();
  const box = page.getByPlaceholder("Comment on Session 3");
  await expect(box).toBeVisible();
  await page.goBack();
  await expect(box).toHaveCount(0);
  await expect(session(page)).toBeVisible();
  await page.goBack();
  await expect(session(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/b2\/iht-desk-calculator$/);
  await ctx.close();
});

test("a glide where motion is welcome, that a finger stops", async ({ browser }) => {
  test.setTimeout(120_000);
  const { ctx, page } = await openLong(browser, DESKTOP);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openSession(page, DESKTOP, { slug: LONG.slug });
  await reading(page).click();
  await list(page).getByRole("searchbox").fill("40");
  await list(page).getByRole("button", { name: /^Step 40,/ }).click();
  await expect(step(page, 40)).toBeFocused();
  expect(await under(step(page, 40))).toBe(20);
  await expect(reading(page)).toHaveText("Step 40 · 36 of 80");
  await page.mouse.move(500, 500);
  await page.mouse.wheel(0, 1500);
  await expect(reading(page)).not.toHaveText("Step 40 · 36 of 80");
  await ctx.close();
});

test("at 390 on a slow connection nothing on the screen moves by itself", async ({ browser }) => {
  test.setTimeout(240_000);
  const { ctx, page, errors } = await openLong(browser, PHONE);
  await page.goto(`/b2/${LONG.slug}`, { waitUntil: "load" });
  await expect(page.getByRole("button", { name: "Expand Session 3" })).toBeVisible({ timeout: 60_000 });
  // The reader's own code is here already, as it is after a first visit: what is slow is the machine and what a session holds.
  await sessionFromMenu(page, PHONE, 1);
  await page.keyboard.press("Escape");
  await expect(session(page)).toHaveCount(0);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 300, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  /* Every frame from the press: where the step being read starts, and how far the scroll has gone. */
  await page.evaluate(() => {
    type Frame = { at: number; top: number; height: number; step: string; y: number };
    const frames: Frame[] = [];
    (window as unknown as { frames: Frame[] }).frames = frames;
    const began = performance.now();
    const look = () => {
      const node = document.querySelector<HTMLElement>("[data-session-scroll]");
      if (node) {
        const from = node.getBoundingClientRect().top;
        const seen = [...node.querySelectorAll<HTMLElement>("[data-read]")].map((one) => ({ id: one.dataset.read!, y: one.getBoundingClientRect().top - from, end: one.getBoundingClientRect().bottom - from }));
        const first = seen.find((one) => one.end > 0);
        if (first) frames.push({ at: Math.round(performance.now() - began), top: node.scrollTop, height: node.scrollHeight, step: first.id, y: first.y });
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await sessionFromMenu(page, PHONE, 3);
  // A step in the middle, before all of it has come; then left alone, then scrolled both ways.
  await reading(page).click();
  await list(page).getByRole("searchbox").fill("45");
  await list(page).getByRole("button", { name: /^Step 45,/ }).click();
  await expect(reading(page)).toHaveText("Step 45 · 41 of 80");
  await page.waitForTimeout(1500);
  for (const by of [700, 700, -900, -900, 500]) {
    await page.evaluate(async (total) => {
      const node = document.querySelector<HTMLElement>("[data-session-scroll]")!;
      for (let at = 0; at < 20; at += 1) {
        node.scrollTop += total / 20;
        await new Promise((next) => requestAnimationFrame(next));
      }
    }, by);
  }
  await page.waitForTimeout(500);
  type Frame = { at: number; top: number; height: number; step: string; y: number };
  const frames = await page.evaluate(() => (window as unknown as { frames: Frame[] }).frames);
  /* Between two frames with the same step at the top, it moved by what was scrolled and by nothing else. A jump the reader asked for
     (the list) is the one place the step changes at once. */
  const jumps = frames.slice(1).flatMap((now, at) => {
    const was = frames[at];
    if (now.step !== was.step) return [];
    const moved = Math.round(now.y - was.y);
    const asked = [0, 35, -35, 45, -45, 25, -25].some((by) => Math.abs(moved + by) <= 1);
    return asked ? [] : [{ was, now, moved }];
  });
  writeFileSync(`${OUT}/scroll-390-slow.json`, `${JSON.stringify({ frames: frames.length, ms: frames.at(-1)!.at - frames[0].at, heights: [...new Set(frames.map((frame) => frame.height))], movedByItself: jumps }, null, 1)}\n`);
  expect(frames.length).toBeGreaterThan(60);
  expect(jumps).toEqual([]);
  expect(errors).toEqual([]);
  await ctx.close();
});

test("read by nobody signed in, with the site's own ways to sign in behind its buttons", async ({ browser }) => {
  test.setTimeout(90_000);
  const { ctx, page, sent, errors } = await openCommunity(browser, DESKTOP, { reader: null });
  const { payroll } = await readSample();
  await openSession(page, DESKTOP);
  await expect(session(page).getByRole("complementary", { name: "The session" })).toBeVisible();
  await expect(page.getByPlaceholder("Comment on Session 3")).toHaveCount(0);
  expect(sent.map((one) => one.answer).join("\n")).not.toContain(payroll.build.slug);
  expect(errors).toEqual([]);
  await ctx.close();
});

/* The pictures: 21, 22 and 24 at every width and in both themes. */
const PICTURES = { "21-top": "21-session-top", "22-steps": "22-session-jump", "24-end": "24-session-end" } as const;
for (const width of [1440, 1180, 900, 390]) {
  for (const theme of ["dusk", "noon"] as const) {
    test(`pictures at ${width}, ${theme}`, async ({ browser }) => {
      test.setTimeout(180_000);
      for (const [name, picture] of Object.entries(PICTURES)) {
        const size = sizeOf(width);
        const community = await openCommunity(browser, size, { theme, scale: 2 });
        await SCENES[picture].go(community.page, community, size);
        await community.page.waitForTimeout(400);
        await noSideways(community.page);
        await community.page.screenshot({ path: `${OUT}/${width}-${theme}-${name}.jpg`, type: "jpeg", quality: 80 });
        expect(community.errors, name).toEqual([]);
        await community.ctx.close();
      }
    });
  }
}
