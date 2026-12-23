// AG-01: on the inheritance tax build, a change to the Estate letter drafter's instructions, made in a named step, makes v2: the tile
// and the panel's head say it, v1 is under More detail, and the step's session lists the change. It needs the dev server.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

async function open(browser: Browser, seed: Record<string, unknown>, errors: string[]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  await installFakeDb(page, seed as ReturnType<typeof draftSeed>);
  await servePictures(page);
  await signIn(page);
  await page.goto(`/compose/${MAP_VISUALISER_BUILDS.iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 });
  return page;
}

/** Edit the agent's instructions from its tile's menu, and save, with the step that changed it when one is given. */
async function edit(page: Page, instructions: string, changedIn?: RegExp) {
  const agent = page.getByTestId("step-card").filter({ hasText: "Estate letter drafter" }).first();
  await agent.scrollIntoViewIfNeeded();
  await agent.click({ position: { x: 300, y: 12 } });
  await agent.getByRole("button", { name: /options$/ }).first().click();
  await page.getByRole("menuitem", { name: /^Edit/ }).click();
  const dialog = page.getByRole("dialog").first();
  await dialog.getByRole("button", { name: /^Edit: What is it called/ }).click();
  await dialog.getByRole("textbox", { name: "System instructions" }).fill(instructions);
  await dialog.getByRole("button", { name: "Review", exact: true }).click();
  if (changedIn) {
    await dialog.getByRole("button", { name: "Changed in" }).click();
    await page.getByRole("menuitemradio", { name: changedIn }).click();
  }
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  return agent.getByTestId("container-eyebrow");
}

type Row = Record<string, unknown>;
/** The build as posted; with `alone`, no other step takes in the agent's output. */
function postedSeed(alone: boolean) {
  const seed = draftSeed("iht");
  const agent = (seed.build_nodes as Row[]).find((row) => row.title === "Estate letter drafter")?.id;
  const without = (payload: Row) => ({ ...payload, ...(Array.isArray(payload.uses) ? { uses: (payload.uses as Row[]).filter((use) => use.node_id !== agent) } : null), ...(payload.tests === agent ? { tests: null } : null) });
  return {
    ...seed,
    builds: (seed.builds as Row[]).map((row) => ({ ...row, status: "published", published_at: "2026-11-02T09:00:00Z" })),
    ...(alone ? { build_nodes: (seed.build_nodes as Row[]).map((row) => ({ ...row, payload: without((row.payload ?? {}) as Row) })) } : null),
  };
}
const notice = (page: Page, version: number) => page.locator("[data-sonner-toast]").filter({ hasText: `Readers can still see v${version}` });

test("a save nothing used replaces the setup, and one with Changed in keeps it", async ({ browser }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  const page = await open(browser, postedSeed(true), errors);
  const panel = page.getByTestId("details-panel");

  await edit(page, "Draft a letter to Mrs Example.");
  // AG-07: the instructions stand behind their own link.
  await panel.getByRole("button", { name: "Show the instructions" }).click();
  await expect(panel).toContainText("Mrs Example");
  await page.waitForTimeout(1000);
  await expect(panel).toContainText("Agent 16 · v1");
  await expect(notice(page, 1)).toHaveCount(0);

  // Still v2, so the save before it kept nothing.
  await expect(await edit(page, "Draft a letter to the client.", /^Step 2 ·/)).toHaveText("Agent · v2");
  await expect(notice(page, 1)).toBeVisible();
  expect(errors).toEqual([]);
});

test("on a posted build a version a step used is kept, the save says so, and Remove leaves the step saying it was not", async ({ browser }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  const page = await open(browser, postedSeed(false), errors);
  const panel = page.getByTestId("details-panel");
  const eyebrow = await edit(page, "Draft a letter to the client.");
  await expect(eyebrow).toHaveText("Agent · v2");
  await expect(notice(page, 1)).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("readers.png") });

  const check = page.getByTestId("step-card").filter({ hasText: "Letters pass the compliance wording" }).first();
  await check.click({ position: { x: 300, y: 12 } });
  await expect(panel).toContainText("Letters pass the compliance wording");
  await expect(panel).toContainText("v1");
  await expect(panel).not.toContainText("not kept");
  await notice(page, 1).getByRole("button", { name: "Remove" }).click();
  await expect(panel).toContainText("v1, not kept");
  await panel.getByText("v1, not kept").first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("not-kept.png") });

  await page.getByTestId("step-card").filter({ hasText: "Estate letter drafter" }).first().click({ position: { x: 300, y: 12 } });
  await expect(panel).toContainText("Agent 16 · v2");
  await expect(panel.getByTestId("details-versions")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a change to an agent's instructions is a new version, and the one before it is kept", async ({ browser }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  const page = await open(browser, draftSeed("iht"), errors);
  const agent = page.getByTestId("step-card").filter({ hasText: "Estate letter drafter" }).first();
  const eyebrow = agent.getByTestId("container-eyebrow");
  await agent.scrollIntoViewIfNeeded();
  await expect(eyebrow).toHaveText("Agent");
  await agent.click({ position: { x: 300, y: 12 } });
  const panel = page.getByTestId("details-panel");
  await expect(panel).toContainText("Agent 16 · v1");
  await expect(panel.getByTestId("details-versions")).toHaveCount(0);

  await agent.getByRole("button", { name: /options$/ }).first().click();
  await page.getByRole("menuitem", { name: /^Edit/ }).click();
  const dialog = page.getByRole("dialog").first();
  await dialog.getByRole("button", { name: /^Edit: What is it called/ }).click();
  await dialog.getByRole("textbox", { name: "System instructions" }).fill("Draft a one-page letter in plain English. Never recommend.");
  await dialog.getByRole("button", { name: "Review", exact: true }).click();
  await dialog.getByRole("button", { name: "Changed in" }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("edit.png") });
  await dialog.getByRole("button", { name: "Changed in" }).click();
  await page.getByRole("menuitemradio", { name: /^Step 2 ·/ }).click();
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toHaveCount(0);

  await expect(eyebrow).toHaveText("Agent · v2");
  await expect(panel).toContainText("Agent 16 · v2");
  // AG-07: the versions before it stand behind the panel's last link.
  await panel.getByTestId("details-more").getByRole("button").first().click();
  await expect(panel.getByTestId("details-version")).toHaveCount(1);
  await expect(panel.getByTestId("details-version")).toContainText("v1, until Step 2");
  await expect(panel.getByTestId("details-version")).toContainText("When a calculation is saved");
  await panel.getByTestId("details-versions").scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("v2.png") });

  const made = page.getByTestId("built-in-session").filter({ hasText: "v2, changed in Step 2" });
  await expect(made).toContainText("Made in this session");
  await made.scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("made.png") });
  expect(errors).toEqual([]);
});
