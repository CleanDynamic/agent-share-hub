import { test, type Page } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { servePictures } from "./storage";
import { ME, N, build, buildSessions, media, nodeTypes, nodes } from "./build";

const OUT = "design/audits/bp/fixture-shots";
const posted = { ...build, status: "published", published_at: "2026-12-02T10:00:00Z" };
const PRIYA = { id: "30000000-0000-4000-8000-000000000001", username: "priya", display_name: "Priya Shah", avatar_url: null };
const TOM = { id: "30000000-0000-4000-8000-000000000002", username: "tom", display_name: "Tom Okafor", avatar_url: null };
const AMARA = { id: ME, username: "amara", display_name: "Amara Bennett", avatar_url: null };
const blank = { work_kind: null, session_key: null, part_key: null, snapshot: null, media_path: null, media_kind: null, used_at: null, used_by: null, deleted_at: null, is_hidden: false, edited_at: null };
const STEP9 = "In iht-engine, write src/engine/iht.ts from iht-rules-2026-27.md. Pure functions only: residenceBand with the taper and a transferred band, reliefOn with the £2.5m allowance and 50% above it, estateOf that adds the pension only for deaths from 6 April 2027, and rateFor with the 36% charity rate. Every figure is a named constant with the tax year in a comment. Then run it over estates-clean.csv and show me five estates in full.";
const COMMENTS = [
  { ...blank, id: "40000000-0000-4000-8000-000000000001", build_id: build.id, node_id: null, parent_id: null, author_id: PRIYA.id, author: PRIYA, body: "We run a similar desk in Edinburgh. The pension change from April 2027 was the part our planners kept getting wrong by hand, so the before and after toggle is exactly what we need.", created_at: "2026-12-03T09:12:00Z" },
  { ...blank, id: "40000000-0000-4000-8000-000000000002", build_id: build.id, node_id: null, parent_id: "40000000-0000-4000-8000-000000000001", author_id: ME, author: AMARA, body: "Thanks. The toggle reads the date of death, so the same estate shows both bills side by side. Scottish estates work the same way for IHT.", created_at: "2026-12-03T10:40:00Z" },
  { ...blank, id: "40000000-0000-4000-8000-000000000003", build_id: build.id, node_id: N[9], parent_id: null, author_id: TOM.id, author: TOM, work_kind: "suggestion", snapshot: { payload: { text: `${STEP9} Add a check that the taper never takes the residence band below zero.` }, was: { payload: { text: STEP9 } } }, body: "Estates just over £2m hit an edge case in our tests. One extra line in the prompt caught it.", created_at: "2026-12-04T14:05:00Z" },
];

async function open(page: Page) {
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message.slice(0, 200)));
  await installFakeDb(page, { node_types: nodeTypes, profiles: [AMARA, PRIYA, TOM], builds: [posted], build_nodes: nodes, build_sessions: buildSessions, build_media: media, build_comments: COMMENTS });
  await servePictures(page);
  await signIn(page);
  await page.addInitScript(() => {
    (window as unknown as { __copied: string }).__copied = "";
    const clip = { writeText: async (text: string) => { (window as unknown as { __copied: string }).__copied = text; }, readText: async () => "" };
    Object.defineProperty(navigator, "clipboard", { value: clip, configurable: true });
  });
  await page.goto(`/b2/${posted.slug}`, { waitUntil: "load" });
  await page.waitForSelector('[data-testid="expand-all"]', { timeout: 60_000 });
  await page.waitForTimeout(2000);
}
const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 90 });
async function toList(page: Page) {
  await page.getByText("8 sessions ·", { exact: false }).first().evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.evaluate(() => window.scrollBy(0, -100));
  await page.waitForTimeout(500);
}

test("desk features", async ({ browser }) => {
  test.setTimeout(300_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark", deviceScaleFactor: 2, acceptDownloads: true });
  const page = await ctx.newPage();
  await open(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await shot(page, "d-01-top");

  // Copy and Download.
  await page.getByTestId("build-copy-for-ai").click();
  await page.waitForTimeout(500);
  writeFileSync(`${OUT}/copy.txt`, await page.evaluate(() => (window as unknown as { __copied: string }).__copied));
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 15_000 }),
    (async () => {
      await page.getByTestId("build-download").click();
      const item = page.getByRole("menuitem").first();
      if (await item.isVisible({ timeout: 1500 }).catch(() => false)) await item.click();
    })(),
  ]);
  console.log("DOWNLOAD", download.suggestedFilename());
  await download.saveAs(`${OUT}/${download.suggestedFilename()}`);
  await page.keyboard.press("Escape");

  // The post folds.
  await page.getByTestId("post-group-head").click();
  await page.waitForTimeout(600);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "d-02-post-folded");
  await page.getByTestId("title-fold").first().click();
  await page.waitForTimeout(400);
  await shot(page, "d-02b-title-folded");
  await page.getByTestId("title-fold").first().click();
  await page.getByTestId("post-group-head").click();
  await page.waitForTimeout(400);

  // Pick a harness in What you need: its sessions light up.
  await page.locator('[data-testid="need-row"] button', { hasText: "Claude Code" }).first().click();
  await page.waitForTimeout(500);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await shot(page, "d-03-pick-harness");
  await page.getByRole("button", { name: "Expand Session 3" }).click();
  await page.waitForTimeout(800);
  await page.locator('[data-testid="session-head"]').nth(2).evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.evaluate(() => window.scrollBy(0, -90));
  await page.waitForTimeout(400);
  await shot(page, "d-04-pick-tiles");

  // Pick a step: its harness, model, tools and files light up in What you need.
  await page.locator('[data-testid="need-row"] button', { hasText: "Claude Code" }).first().click();
  const tile = page.locator(`#step-${N[9]}`).first();
  await tile.click({ position: { x: 40, y: 20 } });
  await page.waitForTimeout(600);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await shot(page, "d-05-step-picked");

  // The Map: the side column turns to Details; a click fills it, a double click opens the tile.
  await toList(page);
  await page.getByRole("radio", { name: "Map" }).or(page.getByRole("button", { name: "Map" })).first().click();
  await page.waitForTimeout(2500);
  const mapTile = page.locator('[data-testid="map-tile"]').nth(3);
  await mapTile.scrollIntoViewIfNeeded();
  await mapTile.click({ position: { x: 30, y: 16 } });
  await page.waitForTimeout(700);
  await toList(page);
  await shot(page, "d-06-map-details");
  await mapTile.dblclick({ position: { x: 30, y: 16 } });
  await page.waitForTimeout(1000);
  await shot(page, "d-07-map-open");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);

  // The comments, below the build.
  const comments = page.getByText(/\d+ comments?|No comments yet/).first();
  if (await comments.count()) {
    await comments.evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.evaluate(() => window.scrollBy(0, -80));
    await page.waitForTimeout(600);
    await shot(page, "d-08-comments");
  } else {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(600);
    await shot(page, "d-08-comments");
  }
  await ctx.close();
});

test("phone features", async ({ browser }) => {
  test.setTimeout(300_000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark", isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await open(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "p-01-top");
  await page.getByTestId("title-fold").first().click();
  await page.getByTestId("post-group-head").click();
  await page.waitForTimeout(400);
  await shot(page, "p-01b-folded");
  await page.getByTestId("title-fold").first().click();
  await page.getByTestId("post-group-head").click();
  await page.waitForTimeout(300);
  const row = page.locator('[data-testid="need-row"]', { hasText: "Claude Code" }).first();
  await row.scrollIntoViewIfNeeded();
  await row.locator("button, a, [role=button]").first().click().catch(async () => row.click());
  await page.waitForTimeout(500);
  await row.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(300);
  await shot(page, "p-02-pick");
  await toList(page);
  await page.waitForTimeout(300);
  await shot(page, "p-03-pick-sessions");
  await ctx.close();
});
