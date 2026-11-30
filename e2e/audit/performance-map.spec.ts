/* MS-13 — the map's size and speed (picked up by `npm run audit:perf`), measured on /dev/map-sandbox with `fiftyTiles`.
 *
 * The method is `performance.spec.ts`'s: the observers go in before the document runs, the app is up before the throttle goes
 * on (so the dev server's module loading is outside the window), and the report is a text file under `e2e/audit/out`. The
 * throttle is the network's (400kbps, 300ms, as the feed's) and, MS13_CPU adds a CPU throttle (1 is none; the audit has none) because scrolling and painting are CPU work.
 *
 *   canvas first paint   from opening the Map view (choosing the fixture) to the canvas being drawn and measured
 *   scroll frames        the gap between animation frames while the canvas scrolls 60px a frame down and back, its 95th percentile
 *   drag start           from the pointer move that lifts the box to the lifted copy being in the page
 *
 * Targets (MS-13 Part 2.5): scroll p95 at most 16 ms (17 as measured: a frame is 16.7), first paint under 300 ms, drag start under 50 ms. Run with
 * `npm run audit:perf`; MS13_LABEL=before|after names the report's lines. */

import { expect, test } from "@playwright/test";
import { installStub, withTheme } from "./support/harness";
import { writeText } from "./support/report";

// A 60 Hz screen gives a frame every 16.7 ms, so "no frame over 16 ms" is read as no dropped frame: a gap of 17 ms or under holds 60 fps.
const TARGET = { scrollP95: 17, firstPaint: 300, dragStart: 50 };
const CPU = Number(process.env.MS13_CPU ?? 1);

const percentile = (values: number[], at: number) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil(at * sorted.length) - 1)] : 0;
};

test.describe.configure({ mode: "serial" });
const lines: string[] = [];
const say = (text = "") => lines.push(text);

for (const mode of ["maker", "reader"] as const) {
  test(`MS-13 — fiftyTiles in ${mode} mode`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    try {
      await withTheme(page, "noon");
      await installStub(page);
      await page.addInitScript(() => {
        const w = window as unknown as { __lifted?: number };
        new MutationObserver(() => {
          if (w.__lifted === undefined && document.querySelector('[data-testid="map-lifted"]')) w.__lifted = performance.now();
        }).observe(document, { childList: true, subtree: true });
      });
      await page.goto(`/dev/map-sandbox?fixture=oneSession&mode=${mode}&width=960`, { waitUntil: "load" });
      await page.waitForSelector('[data-testid="map-canvas"]:not([data-measuring])');
      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 300, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8 });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });

      // 1. First paint: choosing the fixture opens the Map view on fifty tiles.
      const firstPaint = await page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            const select = document.querySelector<HTMLSelectElement>('[data-testid="map-sandbox-fixture"]') as HTMLSelectElement;
            const start = performance.now();
            const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set as (value: string) => void;
            setter.call(select, "fiftyTiles");
            select.dispatchEvent(new Event("change", { bubbles: true }));
            const poll = () => {
              const canvas = document.querySelector('[data-testid="map-canvas"]');
              const opened = (document.querySelector("#map-sandbox-links")?.textContent ?? "").startsWith("50 tiles");
              if (opened && canvas && !canvas.hasAttribute("data-measuring") && canvas.querySelectorAll('[data-testid="map-tile"]').length > 0) requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now() - start)));
              else requestAnimationFrame(poll);
            };
            requestAnimationFrame(poll);
          }),
      );
      await page.waitForTimeout(1500);
      const tilesDrawn = await page.locator('[data-testid="map-canvas"] [data-testid="map-tile"]').count();

      // 2. Scroll frames: 60px a frame (3600px a second, a brisk flick) down to the end and back up, so the sample is a few
      // hundred frames and one slow frame does not set the 95th percentile.
      const frames = await page.evaluate(
        () =>
          new Promise<number[]>((resolve) => {
            const well = document.querySelector<HTMLElement>('[data-testid="map-scroll"]');
            const scrolls = well && well.scrollHeight > well.clientHeight + 10 ? well : null;
            const max = (scrolls ? scrolls.scrollHeight - scrolls.clientHeight : document.documentElement.scrollHeight - innerHeight) - 1;
            const out: number[] = [];
            let at = 0;
            let direction = 1;
            let last = performance.now();
            const tick = (now: number) => {
              out.push(now - last);
              last = now;
              at = Math.min(max, Math.max(0, at + direction * 60));
              if (scrolls) scrolls.scrollTop = at;
              else window.scrollTo(0, at);
              if (at >= max) direction = -1;
              if (!(direction === -1 && at <= 0) && out.length < 600) requestAnimationFrame(tick);
              else resolve(out.slice(1));
            };
            requestAnimationFrame(tick);
          }),
      );
      const p95 = Math.round(percentile(frames, 0.95) * 10) / 10;

      // 3. Drag start (the maker's only).
      let dragStart: number | null = null;
      if (mode === "maker") {
        await page.evaluate(() => {
          const well = document.querySelector<HTMLElement>('[data-testid="map-scroll"]');
          if (well) well.scrollTop = 0;
          window.scrollTo(0, 0);
        });
        const head = page.locator('[data-testid="map-box"]').first();
        await head.scrollIntoViewIfNeeded();
        const rect = await head.boundingBox();
        if (rect) {
          const x = rect.x + rect.width / 2;
          const y = rect.y + 14;
          await page.evaluate(() => {
            const w = window as unknown as { __lifted?: number; __moves: number[] };
            w.__lifted = undefined;
            w.__moves = [];
            // Every pointer move after the press: the one that lifted the box is the last before the lifted copy appeared.
            document.addEventListener("pointerdown", () => document.addEventListener("pointermove", (event) => w.__moves.push(event.timeStamp), { capture: true }), { capture: true, once: true });
          });
          await page.mouse.move(x, y);
          await page.mouse.down();
          await page.mouse.move(x + 6, y + 6);
          await page.mouse.move(x + 40, y + 40, { steps: 3 });
          await page.waitForTimeout(400);
          dragStart = await page.evaluate(() => {
            const w = window as unknown as { __lifted?: number; __moves: number[] };
            if (w.__lifted === undefined) return null;
            const lifted = w.__lifted;
            const before = w.__moves.filter((at) => at <= lifted);
            return before.length ? lifted - before[before.length - 1] : null;
          });
          await page.mouse.up();
        }
      }

      const label = process.env.MS13_LABEL ?? "run";
      say(`MS-13 ${label}: fiftyTiles, ${mode}, ${CPU}x CPU, 400kbps / 300ms`);
      say(`  canvas first paint  ${Math.round(firstPaint)} ms   (target under ${TARGET.firstPaint})`);
      say(`  scroll frame p95    ${p95} ms   (target at most ${TARGET.scrollP95}; ${frames.length} frames, worst ${Math.round(Math.max(...frames))} ms)`);
      say(`  tiles in the page   ${tilesDrawn} of 50`);
      if (mode === "maker") say(`  drag start          ${dragStart === null ? "not measured" : `${Math.round(dragStart)} ms`}   (target under ${TARGET.dragStart})`);
      say();
      expect(frames.length).toBeGreaterThan(5);
    } finally {
      await context.close();
    }
  });
}

test.afterAll(() => {
  if (!lines.length) return;
  const file = writeText(`performance-map-${process.env.MS13_LABEL ?? "run"}-cpu${CPU}.txt`, lines.join("\n"));
  console.log("\n" + lines.join("\n") + `\nwritten: ${file}\n`);
});
