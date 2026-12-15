// WD-03: boxes grow, windows grow. The WD fixture's prompt window (`/dev/kit/pages/sandbox?build=wd&window=prompt-builder-long`),
// its response field filled with 2,000 characters, in a real browser:
//   - the body is the one vertical scroller;
//   - no text box scrolls on its own;
//   - the window stops at the screen's height less 2 * WINDOW_TOP and does not move;
//   - the caret at the end of the text stays in the body's visible rectangle;
//   - short content does not stretch the window;
//   - on a phone with the keyboard standing in as a 390 x 520 viewport, the caret stays in view.
//   npx playwright test e2e/wd/boxes-grow.spec.ts   (the dev server on 127.0.0.1; E2E_BASE_URL points at it)
import { expect, test, type Locator, type Page } from "@playwright/test";

const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:5173";
/** `WINDOW_TOP` in `src/pages/site/compose/modalRecipes.tsx`, spelled out: a Playwright spec does not take the app's path aliases. */
const WINDOW_TOP = 48;
const PROMPT = "/dev/kit/pages/sandbox?build=wd&window=prompt-builder-long&theme=dusk";

const LONG = "A routing rule a person could check by reading one ticket. ".repeat(35).slice(0, 2000);
const SHORT = "Route on the subject first.".padEnd(40, ".");

async function open(page: Page, width: number, height: number): Promise<{ window: Locator; box: Locator }> {
  await page.setViewportSize({ width, height });
  await page.goto(`${BASE}${PROMPT}&viewport=${width < 768 ? "mobile" : "desktop"}`, { waitUntil: "load" });
  const window = page.locator('[role="dialog"]').first();
  await window.waitFor({ timeout: 60_000 });
  await page.evaluate(() => document.fonts?.ready);
  await page.waitForTimeout(500);
  return { window, box: window.locator("textarea").first() };
}

interface Walk {
  scrollers: string[];
  overflowing: string[];
  textareas: Array<{ name: string; scrolls: boolean; resize: string; height: number; minLines: number }>;
}

/** Every element inside `window`: any that scrolls vertically, and any that could (overflow-y auto or scroll). */
async function walk(window: Locator): Promise<Walk> {
  return window.evaluate((root): Walk => {
    const name = (el: Element) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${el.getAttribute("data-testid") ? `[${el.getAttribute("data-testid")}]` : ""}`;
    const out: Walk = { scrollers: [], overflowing: [], textareas: [] };
    for (const el of Array.from(root.querySelectorAll("*")) as HTMLElement[]) {
      const cs = getComputedStyle(el);
      const may = cs.overflowY === "auto" || cs.overflowY === "scroll";
      if (may) out.scrollers.push(name(el));
      if (may && el.scrollHeight > el.clientHeight + 1) out.overflowing.push(name(el));
      if (el instanceof HTMLTextAreaElement) {
        const line = parseFloat(cs.lineHeight) || 20;
        out.textareas.push({ name: name(el), scrolls: el.scrollHeight > el.clientHeight + 1, resize: cs.resize, height: el.getBoundingClientRect().height, minLines: Math.round((el.getBoundingClientRect().height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) / line) });
      }
    }
    return out;
  }, await window.elementHandle());
}

/** The window's body: the one element in it that scrolls vertically. */
const bodyOf = (window: Locator) =>
  window.evaluateHandle((root) => (Array.from(root.querySelectorAll("*")) as HTMLElement[]).find((el) => ["auto", "scroll"].includes(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1) ?? null);

for (const height of [900, 700]) {
  test.describe(`at 1440 x ${height}`, () => {
    test("the body is the one scroller, and no text box scrolls on its own", async ({ page }) => {
      const { window, box } = await open(page, 1440, height);
      await box.fill(LONG);
      const w = await walk(window);
      const body = await bodyOf(window);
      const bodyName = await body.evaluate((el) => (el ? `${el.tagName.toLowerCase()}${el.getAttribute("data-testid") ? `[${el.getAttribute("data-testid")}]` : ""}` : "none"));
      expect(bodyName, "something scrolls: the body").not.toBe("none");
      // The code and log viewers scroll sideways only: their vertical overflow is hidden or visible, so they never appear here.
      expect(w.overflowing.filter((n) => n !== bodyName && !n.startsWith(bodyName)), "an element other than the body scrolls vertically").toEqual([]);
      expect(w.scrollers.length, `elements with overflow-y auto or scroll: ${w.scrollers.join(", ")}`).toBeLessThanOrEqual(1);
      for (const area of w.textareas) {
        expect(area.scrolls, `${area.name} scrolls on its own`).toBe(false);
        expect(area.resize, `${area.name} resize`).toBe("none");
        expect(area.minLines, `${area.name} is at least four lines`).toBeGreaterThanOrEqual(4);
      }
    });

    test("the window stops at its maximum and does not move; header and footer stay in view", async ({ page }) => {
      const { window, box } = await open(page, 1440, height);
      const before = await window.boundingBox();
      await box.fill(LONG);
      const after = await window.boundingBox();
      expect(after!.top ?? after!.y, "top after typing").toBeCloseTo(WINDOW_TOP, 0);
      expect(before!.y, "top before typing").toBeCloseTo(WINDOW_TOP, 0);
      expect(after!.height, "height is the screen less two margins").toBeCloseTo(height - 2 * WINDOW_TOP, 0);
      const head = await window.locator(":scope > *").first().boundingBox();
      const foot = await window.locator(":scope > *").last().boundingBox();
      for (const part of [head!, foot!]) {
        expect(part.y).toBeGreaterThanOrEqual(0);
        expect(part.y + part.height).toBeLessThanOrEqual(height + 0.5);
      }
    });

    test("with the caret at the end of the text, the box's last line is inside the body's visible rectangle", async ({ page }) => {
      const { window, box } = await open(page, 1440, height);
      await box.click();
      await box.fill(LONG);
      await box.press("Control+End");
      await page.keyboard.type(" and one more line");
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      const body = await bodyOf(window);
      const edge = await box.evaluate((el) => {
        const cs = getComputedStyle(el);
        return el.getBoundingClientRect().bottom - parseFloat(cs.paddingBottom);
      });
      const rect = await body.evaluate((el) => (el as HTMLElement).getBoundingClientRect().toJSON());
      expect(edge, "textarea bottom less its padding is above the body's bottom").toBeLessThanOrEqual(rect.bottom + 1);
      expect(edge, "and below the body's top").toBeGreaterThanOrEqual(rect.top - 1);
    });
  });
}

test("short content does not stretch the window, and the body does not scroll", async ({ page }) => {
  const { window, box } = await open(page, 1440, 900);
  // Drop the long fixture text's weight from the page by using an empty section's box: the window is as tall as its content.
  await box.fill(SHORT);
  const h = (await window.boundingBox())!.height;
  const long = await open(page, 1440, 1600);
  const tall = (await long.window.boundingBox())!.height;
  expect(tall, "taller screens never stretch a window past its content").toBeLessThanOrEqual(1600 - 2 * WINDOW_TOP);
  expect(h).toBeLessThanOrEqual(900 - 2 * WINDOW_TOP + 0.5);
  // At 1600 high the fixture's window is shorter than the screen less its margins, so nothing scrolls.
  const body = await bodyOf(long.window);
  expect(await body.evaluate((el) => el === null || (el as HTMLElement).scrollHeight <= (el as HTMLElement).clientHeight + 1), "body does not scroll").toBe(true);
  expect(tall, "the window is shorter than the maximum").toBeLessThan(1600 - 2 * WINDOW_TOP);
});

test.describe("phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("the keyboard (390 x 520) never hides the caret", async ({ page }) => {
    const { box } = await open(page, 390, 844);
    await page.setViewportSize({ width: 390, height: 520 });
    await box.fill(LONG);
    await box.evaluate((el) => {
      (el as HTMLTextAreaElement).focus();
      (el as HTMLTextAreaElement).setSelectionRange(el.value.length, el.value.length);
    });
    const visible = async () =>
      box.evaluate((el) => {
        const cs = getComputedStyle(el);
        const edge = el.getBoundingClientRect().bottom - parseFloat(cs.paddingBottom);
        const vv = window.visualViewport!;
        return { edge, limit: vv.height + vv.offsetTop };
      });
    let seen = await visible();
    expect(seen.edge, "caret line inside the visible viewport").toBeLessThanOrEqual(seen.limit + 1);
    await page.keyboard.type("\nand one more line");
    seen = await visible();
    expect(seen.edge, "after one more line").toBeLessThanOrEqual(seen.limit + 1);
  });
});
