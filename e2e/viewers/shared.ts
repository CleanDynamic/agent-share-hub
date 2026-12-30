// VW-00 Part 2: what the viewers' walks share. The BP fixture's build on the real page, `/b2/<slug>`, with this folder's test-only
// additions, the fake database, and the made-up assets served from design/reference/viewers/source/assets/.
import { expect, type Browser, type Locator, type Page } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";

import { installFakeDb } from "../a11y/fakeDb";
import { AMARA, COMMENTS, PRIYA, TOM, buildSessions, media, nodeTypes, posted } from "../build-page/build";
import { servePictures } from "../build-page/storage";
import { signIn } from "../pagestate/network";
import { LIVE_URL, VIEWER_BYTES } from "./fixture-viewers";

/** Set to true by the prompt that builds the viewer, once its section passes. Until then its walks skip with the message beside it. */
export const READY = {
  panel: true,
  suggestion: true,
  output: true,
  result: true,
  code: true,
  rebuild: true,
  dataset: true,
} as const satisfies Record<string, boolean>;
export type ViewerKey = keyof typeof READY;

export const WAITS: Record<ViewerKey, string> = {
  panel: "Waits for VW-01: the one panel and the growing comment box are not built yet.",
  suggestion: "Waits for VW-02: the suggestion viewer is not built yet.",
  output: "Waits for VW-03: the output viewer is not built yet.",
  result: "Waits for VW-04: the live result viewer is not built yet.",
  code: "Waits for VW-05: the code viewer is not built yet.",
  rebuild: "Waits for VW-06: the rebuild viewer is not built yet.",
  dataset: "Waits for VW-07: the dataset sample viewer is not built yet.",
};

export interface Size {
  name: "desktop" | "phone";
  width: number;
  height: number;
  phone: boolean;
}
export const SIZES: readonly Size[] = [
  { name: "desktop", width: 1440, height: 900, phone: false },
  { name: "phone", width: 390, height: 844, phone: true },
];

/**
 * The viewers' parts, as the walks find them. The first group is drawn today by the picture and step viewers. The second is
 * named here for parts no viewer draws yet: the prompt that builds one draws it by this name, or changes the name here.
 */
export const VIEWER = {
  /** The item on screen: its place among the items. */
  current: "[data-viewer-current]",
  /** The phone's items: the ones beside the one on screen are drawn too, and inert. */
  phoneItem: "section[data-viewer-index]:not([inert])",
  panel: "[data-viewer-panel]",
  block: "[data-viewer-block]",
  conversation: "[data-step-conversation]",
  close: 'button[aria-label="Close"]',

  root: (key: "picture" | "step" | Exclude<ViewerKey, "panel">) => (key === "picture" ? '[data-testid="media-viewer"]' : `[data-testid="${key}-viewer"]`),
  next: "[data-viewer-next]",
  /** The node the item on screen is, or the comment for a suggestion. */
  itemId: "data-item-id",
  /** The part of an item that scrolls inside. */
  scroll: "[data-viewer-item-scroll]",
  /** One of an item's two versions: the names over them on the desktop, the tab's panel on the phone. */
  version: (name: "current" | "suggested" | "original" | "rebuild") => `[data-version="${name}"]`,
  commentBox: "[data-comment-box]",
} as const;

/**
 * The page an artifact runs in (VW README Decision 5): the walk answers for its site with the page and the headers of `artifact-frame/`,
 * so a rule there that stops an artifact stops the walk. Only the site that may frame it differs. `playwright.config.ts` gives the dev
 * server this address; a server already running needs `VITE_ARTIFACT_FRAME_URL` set to it.
 */
export const ARTIFACT_PAGE = "https://artifact-frame.example/";
function artifactPolicy(site: string): string {
  const policy = /Content-Security-Policy = "([^"]+)"/.exec(readFileSync("artifact-frame/netlify.toml", "utf8"))?.[1];
  if (!policy) throw new Error("artifact-frame/netlify.toml has no policy");
  return policy.replace(/frame-ancestors .*$/, `frame-ancestors ${site}`);
}

const HTML = { status: 200, contentType: "text/html; charset=utf-8" };

/** The made-up assets: each output from storage, and the live result from its own origin. Registered last, so it is asked first. */
export async function serveViewerAssets(page: Page): Promise<void> {
  await page.route(/\/storage\/v1\//, async (route) => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    const name = Object.keys(VIEWER_BYTES).find((end) => path.endsWith(`/${end}`));
    if (!name || !["GET", "HEAD"].includes(route.request().method())) return route.fallback();
    const { type, body } = VIEWER_BYTES[name];
    return route.fulfill({ status: 200, contentType: type, headers: { "access-control-allow-origin": "*" }, body: body() });
  });
  await page.route(`${ARTIFACT_PAGE}**`, (route) => route.fulfill({ ...HTML, headers: { "content-security-policy": artifactPolicy(new URL(page.url()).origin) }, body: readFileSync("artifact-frame/index.html") }));
  await page.route(`${new URL(LIVE_URL).origin}/**`, (route) => route.fulfill({ ...HTML, body: VIEWER_BYTES["iht-desk-calculator.html"].body() }));
}

export interface Extra {
  builds?: Record<string, unknown>[];
  build_nodes?: Record<string, unknown>[];
  build_media?: Record<string, unknown>[];
  build_comments?: Record<string, unknown>[];
}

/** `VW_THEME=noon` walks the light theme (VW-08). Its pictures are for looking at, so they go beside the test results. */
const THEME = process.env.VW_THEME === "noon" ? "noon" : "dusk";
const AUDIT = THEME === "noon" ? "test-results/vw-noon" : "design/audits/vw";

/** The build page, dark or light, with what the walk adds to the BP fixture. */
export async function openPage(browser: Browser, size: Size, extra: Extra & { build_nodes: Record<string, unknown>[] }): Promise<Page> {
  const viewport = { width: size.width, height: size.height };
  const context = await browser.newContext({ viewport, colorScheme: THEME === "dusk" ? "dark" : "light", isMobile: size.phone, hasTouch: size.phone, deviceScaleFactor: size.phone ? 2 : 1, ...(process.env.PV_FILM_DIR ? { recordVideo: { dir: process.env.PV_FILM_DIR, size: viewport } } : null) });
  const page = await context.newPage();
  const began = Date.now();
  await page.addInitScript((name) => window.localStorage.setItem("bg-theme", name), THEME);
  await installFakeDb(page, { node_types: nodeTypes, profiles: [AMARA, PRIYA, TOM], builds: [posted], build_sessions: buildSessions, build_media: media, build_comments: COMMENTS, ...extra });
  await servePictures(page);
  await serveViewerAssets(page);
  await signIn(page);
  await page.goto(`/b2/${posted.slug}`, { waitUntil: "load" });
  await page.waitForSelector('[data-testid="build-phone-head"], [data-testid="build-title-block"]', { timeout: 90_000 });
  await page.waitForTimeout(1500);
  loading.set(page, Math.max(0, (Date.now() - began) / 1000 - 1));
  return page;
}

/** How long each page took to load, which its film leaves off (`finishFilm`). */
const loading = new WeakMap<Page, number>();
export const loadOf = (page: Page): number => loading.get(page) ?? 0;

/** A frame taker into one folder of design/audits/vw/films/, emptied first: `00-page.jpg`, `01-open.jpg`, ... */
export const FILMS = `${AUDIT}/films`;
export const PANEL_PICTURES = `${AUDIT}/panels`;
export function frames(page: Page, folder: string): (name: string) => Promise<unknown> {
  const dir = `${FILMS}/${folder}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  let count = 0;
  return async (name) => {
    await page.waitForTimeout(400);
    return page.screenshot({ path: `${dir}/${String(count++).padStart(2, "0")}-${name}.jpg`, type: "jpeg", quality: 90 });
  };
}

/** A session opened: sessions start folded. */
export async function openSession(page: Page, key: string): Promise<void> {
  const session = page.locator(`[data-session-key="${key}"]`);
  await session.scrollIntoViewIfNeeded();
  await session.getByTestId("session-facts").click();
  await page.waitForTimeout(300);
}

/** Presses a piece of the List by its node and the words that name it: the middle of a step's card can be another piece. */
export async function pressPiece(page: Page, session: string, node: string, words: string, { exact = true, before }: { exact?: boolean; before?: () => Promise<unknown> } = {}): Promise<void> {
  await openSession(page, session);
  const piece = page.locator(`[data-node-id="${node}"]`).first();
  await piece.scrollIntoViewIfNeeded();
  await before?.();
  await piece.getByText(words, { exact }).first().click();
}

/** Presses the first place the page shows these words. */
export async function pressWords(page: Page, words: string, { exact = true, before }: { exact?: boolean; before?: () => Promise<unknown> } = {}): Promise<void> {
  const found = page.getByText(words, { exact }).first();
  await found.scrollIntoViewIfNeeded();
  await before?.();
  await found.click();
}

/** Presses a comment's suggested step. The comments are read when the page reaches them. */
export async function pressSuggestion(page: Page, comment: string, before?: () => Promise<unknown>): Promise<void> {
  const tile = page.locator(`[data-comment-id="${comment}"] [data-opens-step]`).first();
  await expect(async () => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(tile).toBeAttached({ timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  await tile.scrollIntoViewIfNeeded();
  await before?.();
  await tile.click();
}

/** One swipe with a finger from the middle of the screen, sideways (`dx`) or up and down (`dy`), or from `at` down the screen. */
export async function swipe(page: Page, { dx = 0, dy = 0, at }: { dx?: number; dy?: number; at?: number }): Promise<void> {
  const x = 195 - dx / 2;
  const y = at ?? 440 - dy / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(x + (dx * i) / 8, y + (dy * i) / 8);
  await page.mouse.up();
  await page.waitForTimeout(450);
}

/** Where a swipe starts over an app that runs: on the block under it, since a finger on the app is the app's. Undefined: the middle. */
async function blockAt(viewer: Locator): Promise<number | undefined> {
  const item = viewer.locator(VIEWER.phoneItem);
  if (!(await item.locator("iframe").count())) return undefined;
  const block = (await item.locator(VIEWER.block).boundingBox())!;
  // Far enough in that the first step of the swipe is still on it.
  return block.y + 60;
}

/** On to the next item: the arrow on the desktop, a swipe up on the phone. */
export async function next(page: Page, viewer: Locator, size: Size): Promise<void> {
  const current = viewer.locator(VIEWER.current);
  const at = Number(await current.getAttribute("data-viewer-current"));
  if (size.phone) await swipe(page, { dy: -360, at: await blockAt(viewer) });
  else await viewer.locator(VIEWER.next).click();
  await expect(current).toHaveAttribute("data-viewer-current", String(at + 1));
  // The desktop draws both items while they slide.
  if (!size.phone) await page.waitForTimeout(450);
}

/** The item on screen: the phone draws its neighbours too. */
export const itemOf = (viewer: Locator, size: Size): Locator => (size.phone ? viewer.locator(VIEWER.phoneItem) : viewer.locator(VIEWER.current));

/** Closed: the round Close on the desktop, and on the phone over an app that runs (there is no room to swipe down under it); a swipe down on the phone. The page is behind it. */
export async function close(page: Page, viewer: Locator, size: Size): Promise<void> {
  if (size.phone && !(await blockAt(viewer))) await swipe(page, { dy: 280 });
  else await viewer.locator(VIEWER.close).click();
  await expect(viewer).toHaveCount(0);
}

/** The video the outputs section plays is made by VW-03 (`fixture-viewers.ts`); say so rather than fail on a missing file. */
export function expectWalkthrough(): void {
  expect(existsSync("design/audits/vw/walk/desk-walkthrough.mp4"), "Make the recording first: design/reference/viewers/source/assets/record-walkthrough.mjs.txt, encoded as design/audits/vw/walk/desk-walkthrough.mp4").toBe(true);
}
