// PV-00 Part 2: what both picture viewer walks share. The BP fixture's build (`e2e/build-page/build.ts`) on the real page,
// `/b2/<slug>`, with the fake database and the post's pictures served from design/reference/build-page/pictures/.
import type { Browser, Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";

import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { servePictures } from "../build-page/storage";
import { AMARA, COMMENTS, PRIYA, TOM, buildSessions, media, nodeTypes, nodes, posted } from "../build-page/build";

/** Where the walks put their frames, one folder each. */
export const FILMS = "design/audits/pv/films";

/** The viewer's parts, as the walks find them. PV-02 and PV-04 draw these; a walk that cannot find one fails there. */
export const VIEWER = {
  root: '[data-testid="media-viewer"]',
  open: "[data-open-viewer]",
  /** The item on screen: `data-viewer-item="picture"` or `"map"`, and its index. */
  current: "[data-viewer-current]",
  caption: "[data-viewer-caption]",
  next: 'button[aria-label="Next picture"]',
  previous: 'button[aria-label="Previous picture"]',
  close: 'button[aria-label="Close"]',
} as const;

/** The build page with the fixture, in the dark theme (or, PV-04's width check, the light one). */
export async function openBuild(browser: Browser, viewport: { width: number; height: number }, phone: boolean, theme: "dusk" | "noon" = "dusk"): Promise<Page> {
  const ctx = await browser.newContext({ viewport, colorScheme: theme === "dusk" ? "dark" : "light", isMobile: phone, hasTouch: phone, deviceScaleFactor: 1, ...(process.env.PV_FILM_DIR ? { recordVideo: { dir: process.env.PV_FILM_DIR, size: viewport } } : null) });
  const page = await ctx.newPage();
  await page.addInitScript((name) => window.localStorage.setItem("bg-theme", name), theme);
  await installFakeDb(page, { node_types: nodeTypes, profiles: [AMARA, PRIYA, TOM], builds: [posted], build_nodes: nodes, build_sessions: buildSessions, build_media: media, build_comments: COMMENTS });
  await servePictures(page);
  await signIn(page);
  await page.goto(`/b2/${posted.slug}`, { waitUntil: "load" });
  await page.waitForSelector('[data-testid="build-phone-head"], [data-testid="build-title-block"]', { timeout: 90_000 });
  await page.waitForTimeout(1500);
  return page;
}

/** A frame taker into one folder, emptied first: `00-page.jpg`, `01-open.jpg`, ... */
export function frames(page: Page, folder: string) {
  const dir = `${FILMS}/${folder}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  let at = 0;
  return (name: string) => page.screenshot({ path: `${dir}/${String(at++).padStart(2, "0")}-${name}.jpg`, type: "jpeg", quality: 90 });
}

/** The build's items, in the order the viewer shows them: the post's four pictures, then the Map. */
export const ITEM_COUNT = media.length + 1;

/**
 * PV-07 Part 3: with `PV_FILM_DIR` set the walk is recorded, and at its end encoded as `design/audits/pv/films/<name>.mp4`,
 * 30 frames a second, H.264 `-preset veryfast`. Without it, nothing is recorded and this does nothing.
 */
export async function finishFilm(page: Page, name: "phone" | "desktop", films: string = FILMS, /** Seconds left off its start: the page loading. */ from = 0): Promise<void> {
  if (!process.env.PV_FILM_DIR) return;
  const video = page.video();
  await page.context().close();
  const source = await video?.path();
  if (!source) return;
  mkdirSync(films, { recursive: true });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(from), "-i", source, "-r", "30", "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", `${films}/${name}.mp4`]);
}
