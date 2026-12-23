// AG-05: on the inheritance tax build, "What could it do without asking?" lists Claude Code's own modes, the picture taken beside
// `04-proposed-approvals.jpg`; the panel's Access section then says each answer in plain words, and offers a model reviewer as a
// Check. It needs the dev server.
import { expect, test, type Page } from "@playwright/test";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

const FILE = `---
name: estate-letter-drafter
description: Drafts the client letter when a calculation is saved
model: haiku
tools: Read, Write
---
When a calculation is saved, draft a one-page letter that explains the figures to the client in plain English.`;

const title = (page: Page) => page.getByTestId("progression-title");
const QUESTION = "What could it do without asking?";

/** The fixture as a draft whose last Claude Code session says how it was approved, as an import or its window records it. */
function seed() {
  const draft = draftSeed("iht");
  return {
    ...draft,
    builds: (draft.builds as unknown as { making: { session_order: string[]; sessions_meta: Record<string, Record<string, unknown>> } }[]).map((row) => {
      const meta = Object.fromEntries(Object.entries(row.making.sessions_meta).map(([key, entry]) => [key, { ...entry, approval_mode: "risky", access: [{ system: "code", scope: "write" }] }]));
      return { ...row, making: { ...row.making, sessions_meta: meta } };
    }),
  };
}

test("the harness's own modes are asked, and the panel says them in plain words", async ({ browser }) => {
  test.setTimeout(200_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await installFakeDb(page, seed() as unknown as ReturnType<typeof draftSeed>);
  await servePictures(page);
  await signIn(page);
  await page.goto(`/compose/${MAP_VISUALISER_BUILDS.iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 });

  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  // TR-10: under More types, which stays open once opened.
  if ((await page.getByTestId("add-more-types").getAttribute("aria-expanded")) === "false") await page.getByTestId("add-more-types").click();
  await page.getByRole("menuitem", { name: /^Agent/ }).click();
  await page.getByRole("button", { name: "Paste its file instead" }).click();
  await page.getByRole("textbox", { name: "The agent's file" }).fill(FILE);
  await page.getByTestId("progression-primary").click();
  for (let i = 0; i < 6 && (await page.getByTestId("progression-next").count()); i += 1) await page.getByTestId("progression-next").click();
  await page.getByTestId("review-row").filter({ hasText: "Without asking" }).getByRole("button").first().click();

  await expect(title(page)).toHaveText(QUESTION);
  await expect(page.getByTestId("agent-own-modes")).toContainText(/Claude Code's own modes\. Session \d+ used acceptEdits\./);
  await expect(page.getByRole("radio", { name: /^acceptEdits/ })).toBeChecked();
  await page.waitForTimeout(400);
  await page.getByRole("dialog").screenshot({ path: test.info().outputPath("04.png") });

  await page.getByRole("radio", { name: /^auto/ }).check({ force: true });
  await page.getByTestId("progression-next").click();
  await expect(page.getByTestId("review-row").filter({ hasText: "Without asking" })).toContainText("auto");
  await page.getByTestId("progression-save").click();

  const access = page.getByTestId("details-panel").getByTestId("details-access");
  await expect(access).toContainText("Can change the code · From Session");
  await expect(access).toContainText("Doesn't ask. A separate model checks actions before they run (auto) · Claude Code applies this");
  await expect(access).toContainText("Network access not recorded");
  // AG-07: the panel's last link arrives in its own chunk, and the panel is measured again with it.
  await page.getByTestId("details-panel").getByTestId("details-more").waitFor();
  // The panel is measured with its Access section, so it scrolls within the window when it is taller.
  await access.getByRole("button", { name: "Add the reviewer as a Check" }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("access.png") });

  await access.getByRole("button", { name: "Add the reviewer as a Check" }).click();
  await expect(page.getByRole("dialog")).toContainText("Estate letter drafter");
  await page.getByRole("textbox", { name: "Test description" }).fill("The letter");
  await page.getByRole("textbox", { name: "Pass criteria" }).fill("Every figure matches");
  await page.getByTestId("progression-next").click();
  await expect(page.getByTestId("check-reviewer-model")).toBeVisible();
  await page.waitForTimeout(400);
  await page.getByRole("dialog").screenshot({ path: test.info().outputPath("reviewer-check.png") });
  expect(errors).toEqual([]);
});

test("on a phone the modes fit the sheet", async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark", hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto("/dev/kit/pages/sandbox?build=ca28&window=agent", { waitUntil: "load" });
  await page.getByRole("button", { name: "Paste its file instead" }).click({ timeout: 60_000 });
  await page.getByRole("textbox", { name: "The agent's file" }).fill(FILE);
  await page.getByTestId("progression-primary").click();
  for (let i = 0; i < 6 && (await title(page).textContent()) !== QUESTION; i += 1) await page.getByTestId("progression-next").click();
  await expect(title(page)).toHaveText(QUESTION);
  await page.waitForTimeout(500);
  await page.screenshot({ path: test.info().outputPath("phone.png") });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
