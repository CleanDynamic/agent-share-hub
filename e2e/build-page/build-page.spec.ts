// BP-08: the build page end to end, from the two walks in design/reference/build-page/fixture/ (features.spec.ts and page.spec.ts).
// The desktop walk at 1440: the head, the folds, Session 3, Show all, Expand all, picking both ways, Copy, Download, the Map with
// Details, the comments. The phone walk at 390: the head, the folds, a harness picked. Both run by the `desktop` project, each in
// its own browser context, so the phone walk gets the phone view (under 768) whatever the project's viewport is.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { servePictures } from "./storage";
import { AMARA, COMMENTS, N, PRIYA, S, TOM, buildSessions, media, nodeTypes, nodes, posted } from "./build";

/**
 * Exactly what Copy gives for the example build. The artefact's `design/reference/build-page/outputs/copy.txt` was written before
 * SW-02 numbered a tile inside a step (Step 4.2) and by the patch, whose unnamed tiles read "null"; this file is the same words in
 * today's numbers, each tile by its own name (design/audits/bp/final.md lists the lines that differ).
 */
const COPY = readFileSync("e2e/build-page/copy.expected.txt", "utf8");

async function open(browser: Browser, phone: boolean): Promise<{ page: Page; errors: string[]; close: () => Promise<void> }> {
  const ctx = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    isMobile: phone,
    hasTouch: phone,
    deviceScaleFactor: 1,
    acceptDownloads: true,
  });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
  await installFakeDb(page, { node_types: nodeTypes, profiles: [AMARA, PRIYA, TOM], builds: [posted], build_nodes: nodes, build_sessions: buildSessions, build_media: media, build_comments: COMMENTS });
  await servePictures(page);
  await signIn(page);
  await page.goto(`/b2/${posted.slug}`, { waitUntil: "load" });
  await page.waitForSelector('[data-testid="build-title-block"], [data-testid="build-phone-head"]', { timeout: 60_000 });
  await page.getByTestId("expand-all").waitFor({ timeout: 60_000 });
  return { page, errors, close: () => ctx.close() };
}

test("the build page, desktop walk", async ({ browser }) => {
  test.setTimeout(240_000);
  const { page, errors, close } = await open(browser, false);
  const heads = page.getByTestId("session-head");
  const head = (key: string) => page.locator(`[data-session-key="${key}"] [data-testid="session-head"]`);
  const need = page.getByTestId("build-need");
  const row = (title: string) => need.getByTestId("need-row").filter({ has: page.getByText(title, { exact: true }) });
  const dock = page.getByTestId("build-action-dock");

  // The head: the title and the post open, every session folded, the actions as pills, no Like or Comment.
  await expect(page.getByTestId("title-fold")).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("post-group-head")).toHaveAttribute("aria-expanded", "true");
  await expect(heads).toHaveCount(8);
  for (let at = 0; at < 8; at += 1) await expect(heads.nth(at)).toHaveAttribute("data-collapsed", "true");
  await expect(page.getByTestId("step-card")).toHaveCount(0);
  for (const name of ["Rebuild", "Copy", "Download", "Save", "Share"]) await expect(dock.getByRole("button", { name, exact: true })).toBeVisible();
  await expect(page.getByTestId("engagement-row")).toHaveCount(0);

  // Fold and open the title, then hide the post whole and show it again.
  await page.getByTestId("title-fold").click();
  await expect(page.getByTestId("title-fold")).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByTestId("build-title-body")).toBeHidden();
  await page.getByTestId("title-fold").click();
  await expect(page.getByTestId("title-fold")).toHaveAttribute("aria-expanded", "true");
  await page.getByTestId("post-group-head").click();
  await expect(page.getByTestId("build-thread")).toBeHidden();
  await expect(page.getByTestId("show-post")).toBeFocused();
  await page.getByTestId("show-post").click();
  await expect(page.getByTestId("build-thread")).toBeVisible();
  await expect(page.getByTestId("post-group-head")).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("show-post")).toHaveCount(0);

  // Open Session 3; Show all on Step 9.
  await page.getByRole("button", { name: "Expand Session 3" }).click();
  await expect(head(S.engine)).not.toHaveAttribute("data-collapsed", "true");
  const step9 = page.locator(`#step-${N[9]}`);
  await expect(step9).toBeVisible();
  const showAll = step9.locator(':scope > [data-testid="show-all"]');
  await expect(showAll).toHaveText("Show all");
  await showAll.click();
  await expect(showAll).toHaveText("Show less");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Expand all, then Collapse all.
  await page.getByTestId("expand-all").click();
  await expect(page.getByTestId("expand-all")).toHaveText("Collapse all");
  for (let at = 0; at < 8; at += 1) await expect(heads.nth(at)).not.toHaveAttribute("data-collapsed", "true");
  await page.getByTestId("expand-all").click();
  await expect(page.getByTestId("expand-all")).toHaveText("Expand all");
  await expect(page.getByTestId("step-card")).toHaveCount(0);

  // Pick Claude Code: Sessions 3 and 8 are lit, the others not.
  const claudeCode = row("Claude Code");
  await claudeCode.getByRole("button").click();
  await expect(claudeCode.getByRole("button")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("build-live")).toHaveText("Claude Code: 8 steps in 2 sessions");
  const ring = (key: string) => head(key).evaluate((el) => getComputedStyle(el).boxShadow);
  expect(await ring(S.engine)).toContain("inset");
  expect(await ring(S.rollout)).toContain("inset");
  expect(await ring(S.data)).not.toContain("inset");

  // Pick Step 9: it lets go of the row, and lights Claude Code and the rules file it uses.
  await page.getByRole("button", { name: "Expand Session 3" }).click();
  await step9.getByText("Write the engine from the rules table", { exact: true }).click();
  await expect(claudeCode.getByRole("button")).toHaveAttribute("aria-pressed", "false");
  await expect(claudeCode).toHaveAttribute("data-lit", "true");
  await expect(row("iht-rules-2026-27.md")).toHaveAttribute("data-lit", "true");
  await expect(row("Gemini")).not.toHaveAttribute("data-lit", "true");
  await page.keyboard.press("Escape");
  await expect(claudeCode).not.toHaveAttribute("data-lit", "true");

  // Copy: the build's own words, exactly as the artefact has them.
  await dock.getByRole("button", { name: "Copy", exact: true }).dispatchEvent("click");
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).not.toBe("");
  const words = await page.evaluate(() => navigator.clipboard.readText());
  expect(words.trimEnd()).toBe(COPY.trimEnd());

  // Download: the Markdown file for an AI, whose first heading is What this file is.
  await page.getByTestId("build-download").focus();
  await page.keyboard.press("Enter");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: "The build, for an AI (.md)" }).click()]);
  expect(download.suggestedFilename()).toBe(`${posted.slug}.md`);
  const file = readFileSync(await download.path(), "utf8");
  expect(file.match(/^#+ .*$/m)?.[0]).toBe("## What this file is");

  // The Map: the side column is Details; a click fills it, a double click opens the step's window.
  await page.getByRole("group", { name: "How to look at the build" }).getByRole("button", { name: "Map" }).click();
  await page.locator("[data-moment-map]").waitFor({ timeout: 30_000 });
  const side = page.getByTestId("build-side-column");
  await expect(side).toHaveAttribute("aria-label", "Details");
  const card = page.locator(`[data-tile-wrap="${N[6]}"] [data-node-id="${N[6]}"]`);
  await card.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(side.getByTestId("reader-details")).toHaveAttribute("data-step", N[6]);
  await card.dblclick();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("group", { name: "How to look at the build" }).getByRole("button", { name: "List" }).click();
  await expect(side).toHaveAttribute("aria-label", "What you need");

  // The comments at the foot of the page, headed by their count.
  const comments = page.locator("#comments");
  await comments.scrollIntoViewIfNeeded();
  await expect(comments.getByRole("heading", { name: /^\d+ comments?$/ }).first()).toBeVisible();
  await expect(comments.getByText("We run a similar desk in Edinburgh", { exact: false })).toBeVisible();
  const list = await page.getByTestId("steps-meta").boundingBox();
  const foot = await comments.boundingBox();
  expect(foot!.y).toBeGreaterThan(list!.y);

  expect(errors).toEqual([]);
  await close();
});

test("the build page, phone walk", async ({ browser }) => {
  test.setTimeout(180_000);
  const { page, errors, close } = await open(browser, true);

  // The head: the phone's head, Rebuild full width and the rest in one row, the title and the post open, every session folded.
  await expect(page.getByTestId("build-phone-head")).toBeVisible();
  const dock = page.getByTestId("build-action-dock");
  await expect(dock.getByTestId("build-rebuild")).toBeVisible();
  for (const id of ["build-copy-for-ai", "build-download", "build-save", "build-share"]) await expect(dock.getByTestId(id)).toBeVisible();
  await expect(page.getByTestId("engagement-row")).toHaveCount(0);
  await expect(page.getByTestId("title-fold")).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("post-group-head")).toHaveAttribute("aria-expanded", "true");
  const heads = page.getByTestId("session-head");
  await expect(heads).toHaveCount(8);
  for (let at = 0; at < 8; at += 1) await expect(heads.nth(at)).toHaveAttribute("data-collapsed", "true");

  // The title folds and the post hides whole; both open again.
  await page.getByTestId("title-fold").click();
  await page.getByTestId("post-group-head").click();
  await expect(page.getByTestId("title-fold")).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByTestId("build-thread")).toBeHidden();
  await page.getByTestId("title-fold").click();
  await page.getByTestId("show-post").click();
  await expect(page.getByTestId("title-fold")).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("post-group-head")).toHaveAttribute("aria-expanded", "true");

  // A harness picked: its row pressed, its two sessions lit.
  const claudeCode = page.getByTestId("build-need").getByTestId("need-row").filter({ has: page.getByText("Claude Code", { exact: true }) });
  await claudeCode.scrollIntoViewIfNeeded();
  await claudeCode.getByRole("button").click();
  await expect(claudeCode.getByRole("button")).toHaveAttribute("aria-pressed", "true");
  await expect(claudeCode).toHaveAttribute("data-lit", "true");
  const ring = (key: string) => page.locator(`[data-session-key="${key}"] [data-testid="session-head"]`).evaluate((el) => getComputedStyle(el).boxShadow);
  expect(await ring(S.engine)).toContain("inset");
  expect(await ring(S.rollout)).toContain("inset");
  expect(await ring(S.data)).not.toContain("inset");

  expect(errors).toEqual([]);
  await close();
});
