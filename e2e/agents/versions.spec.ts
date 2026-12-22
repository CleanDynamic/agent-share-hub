// AG-01: on the inheritance tax build, a change to the Estate letter drafter's instructions, made in a named step, makes v2: the tile
// and the panel's head say it, v1 is under More detail, and the step's session lists the change. It needs the dev server.
import { expect, test } from "@playwright/test";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

test("a change to an agent's instructions is a new version, and the one before it is kept", async ({ browser }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await installFakeDb(page, draftSeed("iht"));
  await servePictures(page);
  await signIn(page);
  await page.goto(`/compose/${MAP_VISUALISER_BUILDS.iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 });

  const agent = page.getByTestId("step-card").filter({ hasText: "Estate letter drafter" }).first();
  const eyebrow = agent.getByTestId("container-eyebrow");
  await agent.scrollIntoViewIfNeeded();
  await expect(eyebrow).toHaveText("Agent · Haiku 5.5");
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

  await expect(eyebrow).toHaveText("Agent · v2 · Haiku 5.5");
  await expect(panel).toContainText("Agent 16 · v2");
  await panel.getByRole("button", { name: "More detail" }).click();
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
