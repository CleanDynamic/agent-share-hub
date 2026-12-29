// RE-13: making a build on its own page, walked on the real page. `support.ts` says what answers. With SHOTS=1 each view is kept in
// test-results/your-ai/.
import { expect, test, type Page } from "@playwright/test";

import { BUILD, VARIABLE, account, clipboard, long, open, seed } from "./support";

const bar = (page: Page) => page.getByTestId("making-bar");
const button = (page: Page, name: string | RegExp) => bar(page).getByRole("button", { name });
const shot = async (page: Page, name: string) => {
  if (!process.env.SHOTS) return;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/your-ai/${name}.png` });
};
/** A whole page load from the dev server, with other walks beside it. */
const RELOADED = { timeout: 45_000 };
async function follow(page: Page) {
  await page.getByTestId("make-this").getByRole("button").click();
  await page.getByRole("menuitem", { name: /Follow on this page/ }).click();
  await expect(bar(page)).toBeVisible();
}
/** Done, next until the bar shows this. */
async function until(page: Page, view: string) {
  for (let hops = 0; hops < 20 && (await bar(page).getAttribute("data-view")) !== view; hops += 1) {
    const was = await bar(page).getByRole("heading").textContent();
    await button(page, "Done, next").click();
    await expect.poll(async () => `${await bar(page).getByRole("heading").textContent()}`).not.toBe(was);
  }
  await expect(bar(page)).toHaveAttribute("data-view", view);
}

for (const phone of [false, true]) {
  const at = phone ? "390" : "1440";
  test(`signed out at ${at}: fill in once, copy each, skip a Check, to the end`, async ({ browser }) => {
    const { page, errors, asked, close } = await open(browser, { phone, scale: process.env.SHOTS ? 2 : 1 });
    await shot(page, `${at}-0-page`);
    await follow(page);
    await expect(bar(page).getByRole("heading")).toHaveText("What to fill in");
    await expect(bar(page)).toContainText("Used in 3 steps");
    await shot(page, `${at}-1-fill`);
    await page.getByRole("textbox", { name: VARIABLE }).fill("C-0147");
    await button(page, "Start").click();
    await expect(bar(page).getByRole("heading")).toHaveText("Step 1 of 15");
    await expect(bar(page)).toContainText("Kept in this browser only.");

    // One variable, three prompts: in each, what they typed is marked on the card and in what is copied.
    let used = 0;
    for (let step = 1; step <= 15; step += 1) {
      const view = await bar(page).getAttribute("data-view");
      if (view === "finished") break;
      if (view === "check") {
        await button(page, "Skip").click();
      } else {
        const marked = await page.locator(`[data-step-stage] mark, section:not([inert]) mark`).count();
        const copy = button(page, /^Copy/);
        if ((await copy.count()) > 0) {
          await copy.click();
          await expect(button(page, "Copied")).toBeVisible();
          const text = await clipboard(page);
          expect(text).not.toContain(`{${VARIABLE}}`);
          expect(text).not.toContain("## Step");
          if (marked > 0) {
            used += 1;
            expect(text).toContain("C-0147");
            await shot(page, `${at}-2-filled-${used}`);
          }
        } else await expect(bar(page)).toContainText("This one is yours to do");
        await button(page, "Done, next").click();
      }
      await expect(bar(page).getByRole("heading")).not.toHaveText(`Step ${step} of 15`);
    }
    expect(used).toBe(3);
    await expect(bar(page).getByRole("heading")).toHaveText("Every step is done");
    await shot(page, `${at}-3-finished`);
    expect(errors).toEqual([]);
    // Nothing they typed left the browser, and no making was asked of the account.
    expect(JSON.stringify(asked)).not.toContain("C-0147");
    expect(asked.map((one) => one.name)).not.toContain("start_making");
    await close();
  });

  test(`at a Check, at ${at}: not as expected, the nearest steps, then help; closing loses nothing`, async ({ browser }) => {
    const { page, asked, close } = await open(browser, { phone, scale: process.env.SHOTS ? 2 : 1 });
    await follow(page);
    await button(page, "Start").click();
    await until(page, "check");
    await expect(page.getByTestId("making-check")).toContainText("The builder saw");
    await page.getByRole("textbox", { name: "What did you get?" }).fill("Two pounds short");
    await shot(page, `${at}-4-check`);
    await button(page, "Not as expected").click();
    await expect(page.getByTestId("making-help")).toContainText("Check the taper by hand");
    const link = page.getByTestId("making-help").getByRole("link");
    await expect(link).toHaveAttribute("href", "/b2/estate-checker#node-50000000-0000-4000-8000-000000000001");
    expect(asked.find((one) => one.name === "published_search")?.args._query).toContain("Two pounds short");
    await shot(page, `${at}-5-help`);
    const heading = await bar(page).getByRole("heading").textContent();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await expect(bar(page)).toHaveCount(0);
    const on = heading?.match(/Step (\d+)/)?.[1];
    await expect(page.getByTestId("make-now")).toHaveText(`You're on step ${on}`);
    await page.reload();
    await expect(page.getByTestId("make-now")).toHaveText(`You're on step ${on}`, RELOADED);
    await shot(page, `${at}-6-carry-on`);
    await follow(page);
    await expect(page.getByTestId("making-help")).toBeVisible();
    // Theirs to say: past it, or again.
    await button(page, "Check it again").click();
    await expect(page.getByRole("textbox", { name: "What did you get?" })).toHaveValue("Two pounds short");
    await button(page, "Not as expected").click();
    await expect(page.getByTestId("making-help")).toBeVisible();
    // Signed out, help is by way of signing in.
    await button(page, "Ask for help with this step").click();
    await expect(page).toHaveURL(/redirect=%2Fb2%2F.*signin=login/);
    await close();
  });
}

test("signed in: kept in the account, copied from their own copy, and help opens a post", async ({ browser }) => {
  const rows = seed();
  const { rows: makings, rpcs } = account(rows);
  const { page, errors, close } = await open(browser, { rows, rpcs, signedIn: true });
  await follow(page);
  await page.getByRole("textbox", { name: VARIABLE }).fill("C-0147");
  await button(page, "Start").click();
  await expect(bar(page)).toContainText("Saved as you go. Stop when you like.");
  await button(page, "Copy prompt").click();
  await expect(button(page, "Copied")).toBeVisible();
  await until(page, "check");
  expect(makings[0]).toMatchObject({ variables: { [VARIABLE]: "C-0147" }, place: "page" });
  const done = makings[0].on_step as number;
  await button(page, "Not as expected").click();
  await button(page, "Ask for help with this step").click();
  await expect(bar(page)).toHaveCount(0);
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(makings[0].on_step).toBe(done);
  expect(errors).toEqual([]);
  await close();
});

test("signing in moves what this browser had, and the page says so", async ({ browser }) => {
  const rows = seed();
  const { rows: makings, rpcs } = account(rows);
  const { page, asked, close } = await open(browser, { rows, rpcs, signedIn: true });
  // Signed in and settled, so that it is the reload that finds what this browser had.
  await expect.poll(() => asked.some((one) => one.name === "list_makings")).toBe(true);
  const first = (rows.build_nodes as { id: string; parent_id: string | null; position: number; type: string }[]).filter((node) => !node.parent_id).sort((a, b) => a.position - b.position)[0].id;
  await page.evaluate(([buildId, slug, id]) => window.localStorage.setItem("making:v1", JSON.stringify([{ buildId, slug, what: "build", key: null, state: "making", onStep: id, variables: { "client ref": "C-0147" }, steps: { [id]: { done: true } }, workedAt: "2026-12-29T10:00:00Z" }])), [BUILD.id, BUILD.slug, first]);
  await page.reload({ waitUntil: "commit" });
  await expect(page.getByText("What you were making in this browser is in Library now.").first()).toBeAttached(RELOADED);
  expect(makings).toHaveLength(1);
  expect(makings[0]).toMatchObject({ variables: { "client ref": "C-0147" } });
  expect((makings[0].steps as { done: boolean }[])[0].done).toBe(true);
  expect(await page.evaluate(() => window.localStorage.getItem("making:v1"))).toBeNull();
  await expect(page.getByTestId("make-now")).toBeVisible();
  await close();
});

test("the keyboard, and what a screen reader hears", async ({ browser }) => {
  const { page, close } = await open(browser, {});
  await page.getByRole("button", { name: "Make this with my AI" }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: /Follow on this page/ }).press("Enter");
  await button(page, "Start").press("Enter");
  await expect(page.getByRole("region", { name: "Making this build" })).toBeVisible();
  await expect(bar(page).getByRole("status")).toHaveText(/^Step 1 of 15\. Desk voice\.$/);
  // Moving the viewer moves the bar, and Done, next moves the viewer. The focus is never lost.
  await page.locator('[data-testid="step-viewer"] [data-viewer-keys]').focus();
  await page.keyboard.press("ArrowRight");
  await expect(bar(page).getByRole("heading")).toHaveText("Step 2 of 15");
  await button(page, "Done, next").press("Enter");
  await expect(page.locator("[data-step-id][data-viewer-item]").first()).toBeVisible();
  await expect(bar(page).getByRole("heading")).toHaveText("Step 3 of 15");
  expect(await page.evaluate(() => document.querySelector('[data-testid="making-bar"]')?.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(bar(page)).toHaveCount(0);
  // Reading ahead and doing step 2 first: step 1 is still to do, but they are on step 3.
  await expect(page.getByTestId("make-now")).toHaveText("You're on step 3");
  await close();
});

test("Copy gives the whole build in numbered parts, with every step in them", async ({ browser }) => {
  const { page, close } = await open(browser, { rows: long(100) });
  await page.getByRole("button", { name: "Make this with my AI" }).click();
  await page.getByRole("menuitem", { name: /^Copy/ }).click();
  const parts: string[] = [await expect.poll(() => clipboard(page)).toContain("Part 1 of").then(() => clipboard(page))];
  const of = Number(parts[0].match(/^Part 1 of (\d+)/)?.[1]);
  for (let n = 2; n <= of; n += 1) {
    await page.getByRole("button", { name: `Copy part ${n}` }).click();
    await expect.poll(() => clipboard(page)).toMatch(new RegExp(`^Part ${n} of ${of}`));
    parts.push(await clipboard(page));
  }
  const all = parts.join("\n");
  for (let at = 1; at <= 100; at += 1) expect(all).toContain(`## Step ${at}: `);
  expect(all).toContain(`https://openbuilds.ai/b2/${BUILD.slug}`);
  await close();
});

test("a hundred steps on a phone: opens, moves and closes as the viewer does today", async ({ browser }) => {
  const { page, errors, close } = await open(browser, { rows: long(100), phone: true });
  const time = (act: () => Promise<unknown>) => (async () => { const from = Date.now(); await act(); return Date.now() - from; })();
  const viewer = page.getByTestId("step-viewer");
  const heading = bar(page).getByRole("heading");
  // Today: a step pressed in the page's own list, one move, close.
  await page.getByTestId("session-facts").first().click();
  await page.locator('#node-40000000-0000-4000-8000-000000000001, [data-node-id="40000000-0000-4000-8000-000000000001"]').first().click({ position: { x: 60, y: 24 } });
  await expect(viewer).toBeVisible();
  const moves = async (press: (n: number) => Promise<void>) => { const took: number[] = []; for (let n = 1; n <= 6; n += 1) took.push(await time(() => press(n))); return took.sort((a, b) => a - b)[3]; };
  await page.locator("[data-viewer-keys]").focus();
  const today = { move: await moves(async (n) => { await page.keyboard.press("ArrowDown"); await expect(page.locator(`[data-step-id="40000000-0000-4000-8000-${String(n + 1).padStart(12, "0")}"][data-viewer-item]`)).toHaveCount(1); }), close: await time(async () => { await page.getByRole("button", { name: "Close", exact: true }).click(); await expect(viewer).toHaveCount(0); }) };
  const now = {
    open: await time(() => follow(page)),
    move: await moves(async (n) => { await button(page, "Done, next").click(); await expect(heading).toHaveText(`Step ${n + 1} of 100`); await expect(page.locator(`[data-step-id="40000000-0000-4000-8000-${String(n + 1).padStart(12, "0")}"][data-viewer-item]`)).toHaveCount(1); }),
    close: await time(async () => { await page.getByRole("button", { name: "Close", exact: true }).click(); await expect(viewer).toHaveCount(0); }),
  };
  console.log(JSON.stringify({ today, now }));
  expect(now.move).toBeLessThan(today.move + 250);
  expect(now.close).toBeLessThan(today.close + 250);
  expect(errors).toEqual([]);
  await close();
});
