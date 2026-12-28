// VW-00 Part 2: the one panel (desktop) and the one block (phone) in all eight viewers, and the comment box typed into and past
// its limit, on the real viewers. The stills are design/audits/vw/panels/panel-<desk|phone>-<n>-<name>.jpg, named as the reference
// names its own (design/reference/viewers/pictures/), so a pair sits side by side.
//
// What every viewer owes is checked the same way in each: the zones in order, four icon-only actions with names, and the comment
// box above the comments. A viewer is skipped until the prompt that builds it; the picture and step viewers wait for VW-01.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { BLOCK, COMMENT_BOX, PANEL } from "../../src/components/post/media/viewerRecipe";
import { N, S, posted } from "../build-page/build";
import { finishFilm } from "../picture-viewer/shared";
import { STEP9_NOW, TOMS, sgComments } from "./fixture-suggestions";
import { ENGINE_NOW, OUTPUTS, rebuild, rebuildNodes, viewerMedia, viewerNodes } from "./fixture-viewers";
import { PANEL_PICTURES, READY, SIZES, VIEWER, WAITS, itemOf, loadOf, openPage, pressPiece, pressSuggestion, pressWords, type Size, type ViewerKey } from "./shared";

const OUT = PANEL_PICTURES;
const still = (page: Page, size: Size, name: string) => page.screenshot({ path: `${OUT}/panel-${size.phone ? "phone" : "desk"}-${name}.jpg`, type: "jpeg", quality: 92 });

interface Panel {
  name: "picture" | "step" | Exclude<ViewerKey, "panel">;
  waitsFor: ViewerKey;
  press: (page: Page) => Promise<unknown>;
  /** The one title in the panel. */
  title: string;
  /** The actions' accessible names, in order: the panel's, then the phone's pills. The suggestion's phone keeps its decision in place of the pills. */
  actions: readonly string[];
  pills: readonly string[] | null;
  placeholder: RegExp;
}

/** Amara reads her own build here, and a builder's own step says Edit in the place of Suggest an edit. */
const EDIT = "(?:Edit|Suggest an edit)";

const PANELS: readonly Panel[] = [
  { name: "picture", waitsFor: "panel", press: (page) => page.locator("[data-open-viewer]").first().click(), title: posted.title, actions: ["Rebuild", "Like", "Save", "Share"], pills: ["Comment", "Rebuild", "Like", "Save"], placeholder: /^Add a comment$/ },
  { name: "step", waitsFor: "panel", press: (page) => pressPiece(page, S.engine, N[9], "Write the engine from the rules table"), title: "Write the engine from the rules table", actions: [EDIT, "Copy", "Save"], pills: ["Comment", EDIT, "Copy", "Save"], placeholder: /^Comment on Step \d+$/ },
  { name: "suggestion", waitsFor: "suggestion", press: (page) => pressSuggestion(page, TOMS), title: "Tom Okafor", actions: ["Open Step", "Copy", "Copy link", "Report"], pills: null, placeholder: /^Reply to @tom$/ },
  { name: "output", waitsFor: "output", press: (page) => pressPiece(page, S.artifact, OUTPUTS.html.node, OUTPUTS.html.name), title: OUTPUTS.html.name, actions: ["Download", "Save", "Share", "Copy link"], pills: ["Comment", "Download", "Share", "Save"], placeholder: /^Comment on Step \d+$/ },
  { name: "result", waitsFor: "result", press: (page) => pressWords(page, "The calculator in daily use on the planning desk", { exact: false }), title: posted.title, actions: ["Open", "Copy link", "Rebuild", "Save"], pills: ["Comment", "Rebuild", "Open", "Save"], placeholder: /^Add a comment$/ },
  { name: "code", waitsFor: "code", press: (page) => pressPiece(page, S.edges, ENGINE_NOW, "src/engine/iht.ts"), title: "src/engine/iht.ts", actions: ["Copy", "Download", "Save", "Share"], pills: ["Comment", "Copy", "Download", "Save"], placeholder: /^Comment on Step [\d.]+$/ },
  { name: "rebuild", waitsFor: "rebuild", press: (page) => pressWords(page, rebuild.title), title: rebuild.title, actions: ["Open", "Compare", "Save", "Share"], pills: ["Comment", "Open", "Compare", "Save"], placeholder: /^Comment on the rebuild$/ },
  { name: "dataset", waitsFor: "dataset", press: (page) => pressPiece(page, S.data, N[4], "Client estates (hypothetical)", { exact: false }), title: "Client estates (hypothetical)", actions: ["Download", "Copy", "Save", "Share"], pills: ["Comment", "Download", "Copy", "Save"], placeholder: /^Comment on Step [\d.]+$/ },
];

const topOf = async (part: Locator) => {
  const box = await part.boundingBox();
  if (!box) throw new Error(`Not drawn: ${part}`);
  return box.y;
};

/** The named buttons, in the order they are drawn, each an icon with its name kept off screen and as its tooltip. */
async function expectIconsOnly(place: Locator, names: readonly string[], height: number) {
  let before = -Infinity;
  for (const name of names) {
    const button = place.getByRole("button", { name: new RegExp(`^${name}`) }).or(place.getByRole("link", { name: new RegExp(`^${name}`) })).first();
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute("title", new RegExp(`^${name}`));
    // A count can stand beside the icon; a word cannot.
    expect((await button.innerText()).trim()).toMatch(/^\d*$/);
    const box = (await button.boundingBox())!;
    expect(box.height).toBeCloseTo(height, 0);
    expect(box.x).toBeGreaterThan(before);
    before = box.x;
  }
}

async function expectPanel(viewer: Locator, panel: Panel) {
  const aside = viewer.locator(VIEWER.panel);
  const title = aside.getByText(panel.title, { exact: true }).first();
  const action = aside.getByRole("button", { name: new RegExp(`^${panel.actions[0]}`) }).or(aside.getByRole("link", { name: new RegExp(`^${panel.actions[0]}`) })).first();
  const count = aside.getByText(/^(No|\d+) (comment|suggestion|repl)(s|y|ies)?( · \d+ suggestions?)?$/).first();
  const box = aside.locator(VIEWER.commentBox);
  await expect(title).toHaveCSS("font-size", `${PANEL.identity.titleSize}px`);
  await expectIconsOnly(aside, panel.actions, PANEL.actions.target);
  await expect(box.locator("textarea")).toHaveAttribute("placeholder", panel.placeholder);
  const tops = [await topOf(title), await topOf(action), await topOf(count), await topOf(box)];
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  // The box is above the comments.
  const first = aside.getByTestId("comment").first();
  if (await first.count()) expect(await topOf(first)).toBeGreaterThan(tops[3]);
}

async function expectBlock(viewer: Locator, panel: Panel, size: Size) {
  const block = itemOf(viewer, size).locator(VIEWER.block);
  await expect(block.getByText(panel.title, { exact: true }).first()).toHaveCSS("font-size", `${BLOCK.titleSize}px`);
  if (panel.pills) await expectIconsOnly(block, panel.pills, BLOCK.pills.height);
  await expect(itemOf(viewer, size).locator(`${VIEWER.commentBox} textarea`)).toHaveAttribute("placeholder", panel.placeholder);
}

const TYPED = "Ran this on our desk's 40 worked cases after the taper fix. Two came out different from the specialist's figures, both second deaths with a transferred residence band. The outputs are below.";
const CASES = ["C-0147", "C-0212", "C-0389", "C-0455", "C-0500", "C-0537", "C-0574", "C-0611"];
const PASTED = Array.from({ length: 40 }, (_, i) => `${String(i + 1).padStart(2, "0")} ${CASES[i % 8]} ${i === 13 || i === 27 ? "expected £132,000, got £167,000" : "matches to the pound"}`).join("\n");

/** The box grows with the words, stops inside the window and scrolls there, and is one line again when it is empty. */
async function expectGrowing(page: Page, viewer: Locator, size: Size) {
  const shell = (size.phone ? itemOf(viewer, size) : viewer).locator(VIEWER.commentBox);
  const words = shell.locator("textarea");
  const height = async () => (await shell.boundingBox())!.height;
  const post = shell.getByRole("button", { name: "Post" });
  const empty = await post.evaluate((el) => getComputedStyle(el).backgroundColor);
  const rest = await height();
  await words.fill(TYPED);
  await page.waitForTimeout(300);
  expect(await height()).toBeGreaterThan(rest + COMMENT_BOX.textLine);
  expect(await post.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(empty);
  await still(page, size, "8-typing");
  await words.fill(`${TYPED}\n\n${PASTED}`);
  await page.waitForTimeout(300);
  const full = (await shell.boundingBox())!;
  expect(full.y).toBeGreaterThanOrEqual((size.phone ? COMMENT_BOX.phoneTop : COMMENT_BOX.windowEnd) - 1);
  expect(full.y + full.height).toBeLessThanOrEqual(size.height - (size.phone ? COMMENT_BOX.foot.below : COMMENT_BOX.windowEnd) + 1);
  expect(await words.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await still(page, size, "9-full");
  await words.fill("");
  await page.waitForTimeout(300);
  expect(await height()).toBeCloseTo(rest, 0);
}

// Step 6 as Amara edited it, on top of what the other viewers need.
const panelNodes = viewerNodes.map((node) => (node.id === N[9] ? { ...node, payload: { ...node.payload, text: STEP9_NOW } } : node));

for (const [at, panel] of PANELS.entries())
  for (const size of SIZES) {
    test(`panel, ${panel.name}, ${size.name}`, async ({ browser }) => {
      test.skip(!READY[panel.waitsFor], WAITS[panel.waitsFor]);
      test.setTimeout(180_000);
      mkdirSync(OUT, { recursive: true });
      const page = await openPage(browser, size, { builds: [{ ...posted, rebuild_count: 1 }, rebuild], build_nodes: [...panelNodes, ...rebuildNodes], build_media: viewerMedia, build_comments: sgComments });
      await panel.press(page);
      const viewer = page.locator(VIEWER.root(panel.name));
      await expect(viewer).toBeVisible();
      await page.waitForTimeout(600);
      await still(page, size, `${at}-${panel.name}`);
      if (size.phone) await expectBlock(viewer, panel, size);
      else await expectPanel(viewer, panel);
      if (panel.name === "step") await expectGrowing(page, viewer, size);
      await finishFilm(page, size.name, `${OUT}/${at}-${panel.name}`, loadOf(page));
      if (!page.isClosed()) await page.context().close();
    });
  }
