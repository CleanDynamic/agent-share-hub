// VW-00 Part 2: the five-viewers film's walk (design/reference/viewers/openbuilds-five-viewers.mp4), on the real viewers: all
// outputs, the live result, code, rebuilds and dataset samples. The film is one take; here each section is its own test, because
// each viewer is built by its own prompt and is skipped until then.
//
// Frames go to design/audits/vw/films/<section>/<size>/. The page numbers its steps another way than the film does
// (design/audits/vw/vw-00-before.md, section 10), so a section finds a step by its node and writes no number.
import { expect, test, type Locator, type Page } from "@playwright/test";

import { N, S, posted } from "../build-page/build";
import { finishFilm } from "../picture-viewer/shared";
import { CHANGED, ENGINE_NOW, LIVE_URL, OUTPUTS, OUTPUT_ORDER, rebuild, rebuildNodes, viewerMedia, viewerNodes } from "./fixture-viewers";
import { FILMS, READY, SIZES, VIEWER, WAITS, close, expectWalkthrough, frames, itemOf, next, loadOf, openPage, pressPiece, pressWords, swipe, type Size, type ViewerKey } from "./shared";

interface Section {
  key: Exclude<ViewerKey, "panel" | "suggestion">;
  folder: string;
  /** Presses what opens the viewer, on the build page. */
  press: (page: Page, frame: (name: string) => Promise<unknown>) => Promise<unknown>;
  walk: (page: Page, viewer: Locator, size: Size, frame: (name: string) => Promise<unknown>) => Promise<unknown>;
}

const toTheEnd = (item: Locator) => item.locator(VIEWER.scroll).evaluate((el) => el.scrollTo({ top: el.scrollHeight }));

/** Pressed where it is drawn: the app is scaled to the stage, and Playwright's own click reckons without the scale. */
async function pressInApp(item: Locator, selector: string) {
  const box = (await item.locator("iframe").boundingBox())!;
  const at = await item.frameLocator("iframe").locator(selector).evaluate((el) => {
    el.scrollIntoView({ block: "nearest" });
    const { x, y, width, height } = el.getBoundingClientRect();
    return { x: (x + width / 2) / window.innerWidth, y: (y + height / 2) / window.innerHeight };
  });
  await item.page().mouse.click(box.x + at.x * box.width, box.y + at.y * box.height);
}

/** The calculator's own toggle, clicked inside its frame: it is running, not a picture. */
async function runCalculator(item: Locator, frame: (name: string) => Promise<unknown>) {
  const app = item.frameLocator("iframe");
  await pressInApp(item, '[data-d="before"]');
  await expect(app.getByText("£2,041,200").first()).toBeVisible();
  await frame("app-before");
  await pressInApp(item, '[data-d="after"]');
  await expect(app.getByText("£2,575,800").first()).toBeVisible();
  await frame("app-after");
}

/** Decision 5: a page runs without the site's rights. */
async function expectFenced(item: Locator) {
  const rights = ((await item.locator("iframe").getAttribute("sandbox")) ?? "missing").split(/\s+/);
  expect(rights).toContain("allow-scripts");
  expect(rights.filter((right) => right === "missing" || right === "allow-same-origin" || right.startsWith("allow-top-navigation"))).toEqual([]);
}

const SECTIONS: readonly Section[] = [
  {
    key: "output",
    folder: "1-outputs",
    press: async (page, frame) => {
      expectWalkthrough();
      await pressPiece(page, S.rules, OUTPUTS.text.node, OUTPUTS.text.name, { before: () => frame("page") });
    },
    walk: async (page, viewer, size, frame) => {
      for (const [at, key] of OUTPUT_ORDER.entries()) {
        if (at > 0) await next(page, viewer, size);
        await expect(viewer.locator(VIEWER.current)).toHaveAttribute(VIEWER.itemId, OUTPUTS[key].node);
        const item = itemOf(viewer, size);
        await frame(key);
        if (key === "text") {
          await toTheEnd(item);
          await frame("text-end");
          // The film leaves out this one: a file with only its name and size kept, which has its card.
          await next(page, viewer, size);
          await expect(viewer.locator(VIEWER.current)).toHaveAttribute(VIEWER.itemId, N[7]);
          await frame("file-card");
        } else if (key === "html") {
          await expectFenced(item);
          await runCalculator(item, frame);
        } else if (key === "document") {
          await expect(item.getByText(/^Page 1/)).toBeVisible();
          await toTheEnd(item);
          await frame("document-end");
        } else if (key === "audio" || key === "video") {
          await item.getByRole("button", { name: /^Play/ }).click();
          await expect.poll(() => item.locator(key).evaluate((el) => (el as HTMLMediaElement).currentTime)).toBeGreaterThan(0.5);
          await frame(`${key}-playing`);
        }
      }
    },
  },
  {
    key: "result",
    folder: "2-result",
    press: (page, frame) => pressWords(page, "The calculator in daily use on the planning desk", { exact: false, before: () => frame("page") }),
    walk: async (_page, viewer, size, frame) => {
      const item = itemOf(viewer, size);
      await expect(item.locator("iframe")).toHaveAttribute("src", LIVE_URL);
      await expectFenced(item);
      await runCalculator(item, frame);
      // The app at the other width, and back. It is not loaded again: the toggle inside it stays where it was left.
      const [here, there] = size.phone ? ["Phone", "Desktop"] : ["Desktop", "Phone"];
      await viewer.getByRole("tab", { name: there }).click();
      await expect(viewer.getByRole("tab", { name: there })).toHaveAttribute("aria-selected", "true");
      await expect(item.frameLocator("iframe").getByText("£2,575,800").first()).toBeVisible();
      await frame(there.toLowerCase());
      await viewer.getByRole("tab", { name: here }).click();
      await frame(here.toLowerCase());
    },
  },
  {
    key: "code",
    folder: "3-code",
    press: (page, frame) => pressPiece(page, S.edges, ENGINE_NOW, "src/engine/iht.ts", { before: () => frame("page") }),
    walk: async (_page, viewer, size, frame) => {
      const item = () => itemOf(viewer, size);
      await expect(viewer.locator(VIEWER.current)).toHaveAttribute(VIEWER.itemId, ENGINE_NOW);
      // The change against the version Step 6 made, then the rest of the file.
      await expect(item()).toContainText("+2 −2");
      if (size.phone) {
        await toTheEnd(item());
        await frame("end");
      }
      await item().getByRole("tabpanel").getByRole("button", { name: "Copy" }).click();
      await expect(item().getByRole("button", { name: "Copied" })).toBeVisible();
      await frame("copied");
      // The other files, by their tabs. Neither has an earlier version, so each shows whole with its line count.
      for (const [name, file] of [["src/engine/gifts.ts", N[16]], ["tests/edge-cases.test.ts", N[14]]]) {
        await viewer.getByRole("tab", { name }).click();
        await expect(viewer.locator(VIEWER.current)).toHaveAttribute(VIEWER.itemId, file);
        await expect(item()).toContainText(/\d+ lines/);
        await frame(name.split("/").pop()!.split(".")[0]);
      }
    },
  },
  {
    key: "rebuild",
    folder: "4-rebuilds",
    press: (page, frame) => pressWords(page, rebuild.title, { before: () => frame("page") }),
    walk: async (page, viewer, size, frame) => {
      for (const [at, change] of CHANGED.entries()) {
        if (at > 0) await next(page, viewer, size);
        await expect(viewer.locator(VIEWER.current)).toHaveAttribute(VIEWER.itemId, change.node);
        const item = itemOf(viewer, size);
        if (size.phone) await expect(item.getByRole("tab", { name: "Rebuild" })).toHaveAttribute("aria-selected", "true");
        await expect(item.locator(VIEWER.version("rebuild"))).toBeVisible();
        await frame(`change-${at + 1}`);
        if (at === 0) {
          await expect(item.locator(VIEWER.version("rebuild"))).toContainText("as Excel");
          if (size.phone) await swipe(page, { dx: 220 });
          await expect(item.locator(VIEWER.version("original"))).not.toContainText("as Excel");
          await frame("original");
          if (size.phone) await swipe(page, { dx: -220 });
        }
      }
      // Only the changed steps are items: the third is the last.
      if (!size.phone) await expect(viewer.locator(VIEWER.next)).toHaveCount(0);
    },
  },
  {
    key: "dataset",
    folder: "5-dataset",
    press: (page, frame) => pressPiece(page, S.data, N[4], "Client estates (hypothetical)", { exact: false, before: () => frame("page") }),
    walk: async (_page, viewer, size, frame) => {
      const item = itemOf(viewer, size);
      await expect(item.getByRole("columnheader", { name: "client_ref" })).toBeVisible();
      await expect(item.getByRole("cell", { name: "2,850,000" })).toBeVisible();
      const scroll = item.locator(VIEWER.scroll);
      await scroll.evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
      await expect(item.getByRole("columnheader", { name: "transferred_rnrb_pct" })).toBeInViewport();
      await frame("sideways");
      await scroll.evaluate((el) => el.scrollTo({ left: el.scrollWidth, top: el.scrollHeight }));
      await frame("down");
      await scroll.evaluate((el) => el.scrollTo({ left: 0, top: 0 }));
    },
  },
];

for (const section of SECTIONS)
  for (const size of SIZES) {
    test(`${section.key} viewer, ${size.name} walk`, async ({ browser }) => {
      test.skip(!READY[section.key], WAITS[section.key]);
      test.setTimeout(240_000);
      const page = await openPage(browser, size, { builds: [{ ...posted, rebuild_count: 1 }, rebuild], build_nodes: [...viewerNodes, ...rebuildNodes], build_media: viewerMedia });
      const frame = frames(page, `${section.folder}/${size.name}`);
      await section.press(page, frame);
      const viewer = page.locator(VIEWER.root(section.key));
      await expect(viewer).toBeVisible();
      await frame("open");
      await section.walk(page, viewer, size, frame);
      await close(page, viewer, size);
      await frame("closed");
      await finishFilm(page, size.name, `${FILMS}/${section.folder}`, loadOf(page));
    });
  }
