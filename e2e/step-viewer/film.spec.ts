// ST-00 Part 2: the walks of design/reference/step-viewer/'s two films, on the real step viewer. The BP fixture's build
// (`e2e/build-page/build.ts`) on `/b2/<slug>`, dark: open Session 3, press Step 6's card, read its card to the end, open its
// conversation, go on through the build's steps to the Result, try past the end, and close.
//
// Frames go to design/audits/st/films/phone/ and desktop/, beside design/reference/step-viewer/pictures/. The reference numbers
// steps another way than the page does, and the page's numbering will change again (TR-02), so the walk names steps by their
// node and counts none. The reference's "code" picture is the window of what Step 6 made, src/engine/iht.ts, a piece of its step.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { mkdirSync, rmSync } from "node:fs";

import { N, S, nodes } from "../build-page/build";
import { openBuild } from "../picture-viewer/shared";

/** ST-02 turns this on: the phone layout is drawn. */
const PHONE_STEP_VIEWER_READY = false;
/** ST-03 turns this on: the desktop layout is drawn. */
const DESKTOP_STEP_VIEWER_READY = false;

const FILMS = "design/audits/st/films";

/** The viewer's parts, as the walks find them. ST-02 and ST-03 draw these; a walk that cannot find one fails there. */
const VIEWER = {
  root: '[data-testid="step-viewer"]',
  /** The item on screen: its index, `data-viewer-item="step"` or `"result"`, and a step's node in `data-step-id`. */
  current: "[data-viewer-current]",
  /** The part of the step card that scrolls when the step is taller than its space. */
  cardScroll: "[data-step-card-scroll]",
  /** The step's comments and suggestions: a sheet on the phone, in the panel on desktop. */
  conversation: "[data-step-conversation]",
  /** A number or chip in Sent with it, Made, Made by or Used in, by the node it names. */
  piece: (id: string) => `[data-step-piece="${id}"]`,
  next: 'button[aria-label="Next step"]',
  previous: 'button[aria-label="Previous step"]',
  close: 'button[aria-label="Close"]',
} as const;

/** The step's card in the List: Step 6, "Write the engine from the rules table". */
const STEP_6 = N[9];
/** What Step 6 made: src/engine/iht.ts. */
const ENGINE_CODE = N[10];
/** The steps the reference has a picture of, by the frame's name. */
const PICTURED = new Map<string | null, string>([
  [N[11], "check"],
  [N[12], "prompt"],
  [N[18], "file"],
  [N[22], "agent"],
]);

function frames(page: Page, folder: string) {
  const dir = `${FILMS}/${folder}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  let count = 0;
  return (name: string) => page.screenshot({ path: `${dir}/${String(count++).padStart(2, "0")}-${name}.jpg`, type: "jpeg", quality: 90 });
}

/** Session 3 opened (sessions start folded), then its first step's card pressed once. */
async function pressStep6(page: Page, frame: (name: string) => Promise<unknown>): Promise<Locator> {
  const session = page.locator(`[data-session-key="${S.engine}"]`);
  await session.scrollIntoViewIfNeeded();
  await session.getByTestId("session-facts").click();
  const card = page.locator(`[data-node-id="${STEP_6}"]`).first();
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await frame("page");
  // Its title, not its middle: the middle of the card is the repository inside it (6.2), a piece of its own.
  await card.getByText("Write the engine from the rules table", { exact: true }).first().click();
  const viewer = page.locator(VIEWER.root);
  await expect(viewer).toBeVisible();
  await expect(viewer.locator(VIEWER.current)).toHaveAttribute("data-step-id", STEP_6);
  await page.waitForTimeout(400);
  await frame("open");
  return viewer;
}

/** The card on screen scrolled to its end: its Response comes into view. */
async function readToTheEnd(page: Page, viewer: Locator) {
  await viewer.locator(`${VIEWER.current} ${VIEWER.cardScroll}`).evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
  await page.waitForTimeout(250);
}

/** What the step made opens in its own window above the viewer, and closing that returns to the step, scrolled where it was. */
async function openMadeCode(page: Page, viewer: Locator, frame: (name: string) => Promise<unknown>) {
  const scrolled = () => viewer.locator(`${VIEWER.current} ${VIEWER.cardScroll}`).evaluate((el) => el.scrollTop);
  const before = await scrolled();
  await viewer.locator(VIEWER.piece(ENGINE_CODE)).first().click();
  const window = page.getByTestId("part-window");
  await expect(window).toBeVisible();
  await page.waitForTimeout(400);
  await frame("code");
  await page.keyboard.press("Escape");
  await expect(window).toHaveCount(0);
  await expect(viewer.locator(VIEWER.current)).toHaveAttribute("data-step-id", STEP_6);
  expect(await scrolled()).toBe(before);
}

/** On from Step 6, one item at a time, to the Result. Returns the Result's index. */
async function goToTheResult(viewer: Locator, frame: (name: string) => Promise<unknown>, move: () => Promise<unknown>): Promise<number> {
  const current = viewer.locator(VIEWER.current);
  let index = Number(await current.getAttribute("data-viewer-current"));
  // No build has more items than nodes, so a viewer that never reaches its Result stops the walk.
  while ((await current.getAttribute("data-viewer-item")) !== "result" && index < nodes.length) {
    await move();
    await expect(current).toHaveAttribute("data-viewer-current", String(++index));
    const name = PICTURED.get(await current.getAttribute("data-step-id"));
    if (name) await frame(name);
  }
  return index;
}

/** One vertical swipe with a finger, `dy` up (negative) or down (positive). */
async function swipe(page: Page, dy: number, from = dy < 0 ? 640 : 300) {
  await page.mouse.move(195, from);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(195, from + (dy * i) / 8);
  await page.mouse.up();
  await page.waitForTimeout(450);
}

test("step viewer, phone walk", async ({ browser }) => {
  test.skip(!PHONE_STEP_VIEWER_READY, "Waits for ST-02: the phone step viewer is not drawn yet.");
  test.setTimeout(240_000);
  const page = await openBuild(browser, { width: 390, height: 844 }, true);
  const frame = frames(page, "phone");
  const viewer = await pressStep6(page, frame);

  await readToTheEnd(page, viewer);
  await frame("prompt-in-full");

  // Its one suggestion, in the sheet. Comment opens it: the fixture is signed in as the builder, whose other pill is Edit.
  // Swiping the sheet down closes it and leaves the viewer on Step 6.
  await viewer.getByRole("button", { name: /^Comment/ }).first().click();
  const sheet = page.locator(VIEWER.conversation);
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText("1 suggestion");
  await page.waitForTimeout(400);
  await frame("suggestion");
  await swipe(page, 300, 270);
  await expect(sheet).toHaveCount(0);
  await expect(viewer.locator(VIEWER.current)).toHaveAttribute("data-step-id", STEP_6);

  await openMadeCode(page, viewer, frame);

  // Up through the rest of the build's steps to its Result.
  const last = await goToTheResult(viewer, frame, () => swipe(page, -360));
  await expect(viewer.locator(VIEWER.current)).toHaveAttribute("data-viewer-item", "result");
  await frame("end");

  // Nothing follows the Result: it gives a little and settles.
  await swipe(page, -300);
  await expect(viewer.locator(VIEWER.current)).toHaveAttribute("data-viewer-current", String(last));

  await swipe(page, 280);
  await expect(viewer).toHaveCount(0);
  await frame("closed");
});

test("step viewer, desktop walk", async ({ browser }) => {
  test.skip(!DESKTOP_STEP_VIEWER_READY, "Waits for ST-03: the desktop step viewer is not drawn yet.");
  test.setTimeout(240_000);
  const page = await openBuild(browser, { width: 1440, height: 900 }, false);
  const frame = frames(page, "desktop");
  const viewer = await pressStep6(page, frame);

  await readToTheEnd(page, viewer);

  // Its one suggestion is in the panel, under the action bar.
  const conversation = viewer.locator(VIEWER.conversation);
  await expect(conversation).toContainText("1 suggestion");
  await conversation.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await frame("suggestion");

  await openMadeCode(page, viewer, frame);

  // Next through the rest of the build's steps to its Result, where Next is gone.
  await goToTheResult(viewer, frame, async () => {
    await viewer.locator(VIEWER.next).click();
    await page.waitForTimeout(350);
  });
  await expect(viewer.locator(VIEWER.current)).toHaveAttribute("data-viewer-item", "result");
  await expect(viewer.locator(VIEWER.next)).toHaveCount(0);
  await expect(viewer.locator(VIEWER.previous)).toBeVisible();
  await frame("end");

  await viewer.locator(VIEWER.close).click();
  await expect(viewer).toHaveCount(0);
  await frame("closed");
});
