// AG-02: on the inheritance tax build, Add › Agent asks "What are you recording?" first: the picture is taken beside
// `01-proposed-what-are-you-recording.jpg`. Then three of its paths save where they say: work inside a step makes a subagent under
// that step, a change makes the agent's v2, and A team opens the Team progression. It needs the dev server.
import { expect, test, type Page } from "@playwright/test";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

const next = (page: Page) => page.getByTestId("progression-next").click();
const title = (page: Page) => page.getByTestId("progression-title");
const answer = (page: Page, name: RegExp) => page.getByRole("radio", { name }).check({ force: true });

async function openAdd(page: Page) {
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  // TR-10: under More types, which stays open once opened.
  if ((await page.getByTestId("add-more-types").getAttribute("aria-expanded")) === "false") await page.getByTestId("add-more-types").click();
  await page.getByRole("menuitem", { name: /^Agent/ }).click();
  await expect(title(page)).toHaveText("What are you recording?");
}

test("What are you recording? picks the questions, and each path saves where it says", async ({ browser }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // The fixture's site has no `team` type; this one has it switched on.
  const seed = draftSeed("iht");
  const types = seed.node_types as Record<string, unknown>[];
  await installFakeDb(page, { ...seed, node_types: [...types, { ...types[0], key: "team", label: "Team", is_active: true }] });
  await servePictures(page);
  await signIn(page);
  await page.goto(`/compose/${MAP_VISUALISER_BUILDS.iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 });

  // The picture.
  await openAdd(page);
  await expect(page.getByTestId("choice-row")).toHaveCount(6);
  await answer(page, /^An agent I made/);
  await page.waitForTimeout(400);
  await page.getByRole("dialog").screenshot({ path: test.info().outputPath("01.png") });

  // Work an agent did inside a step.
  await answer(page, /^Work an agent did inside a step/);
  await next(page);
  await expect(page.getByTestId("progression-eyebrow")).toHaveText("Add an agent · Question 1 of 2");
  await page.getByRole("button", { name: "Step", exact: true }).click();
  await page.getByRole("menuitemradio", { name: /^Step 2 ·|^2 ·/ }).click();
  await next(page);
  await page.getByRole("textbox", { name: "What it was asked" }).fill("Check the 2026 thresholds against the Budget");
  await page.getByRole("textbox", { name: "What it returned" }).fill("Two were out of date");
  await next(page);
  await page.screenshot({ path: test.info().outputPath("inside-review.png") });
  await page.getByTestId("progression-save").click();
  const step = page.getByTestId("step-card").filter({ hasText: "Check the 2026 thresholds against the Budget" }).first();
  await expect(step).toContainText("Two were out of date");
  await step.scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("inside.png") });

  // A change to an agent.
  await openAdd(page);
  await answer(page, /^A change to an agent/);
  await next(page);
  await answer(page, /Estate letter drafter/);
  await next(page);
  await page.getByRole("checkbox", { name: "Its instructions" }).check({ force: true });
  await page.getByRole("textbox", { name: "System instructions", exact: true }).fill("Draft a one-page letter in plain English. Never recommend.");
  await page.screenshot({ path: test.info().outputPath("changed.png") });
  await next(page);
  await page.screenshot({ path: test.info().outputPath("change-review.png") });
  // What was asked is above More detail.
  const top = async (id: string, text: string) => (await page.getByTestId(id).filter({ hasText: text }).boundingBox())?.y ?? NaN;
  expect(await top("review-row", "Changed")).toBeLessThan(await top("aside-row", "Changed in"));
  await page.getByTestId("progression-save").click();
  const agent = page.getByTestId("step-card").filter({ hasText: "Estate letter drafter" }).first();
  // AG-07: its model is on the line under its title.
  await expect(agent.getByTestId("container-eyebrow")).toHaveText("Agent · v2");
  await expect(agent).toContainText("Haiku 5.5");

  // A run that started on its own, by a new agent: no model was asked, so none is said.
  await openAdd(page);
  await answer(page, /^A run that started on its own/);
  await next(page);
  await answer(page, /^A new agent/);
  await page.getByRole("textbox", { name: "Name" }).fill("Night watch");
  await next(page);
  await page.getByRole("checkbox", { name: "On a schedule" }).check({ force: true });
  await next(page);
  // AG-09: only a schedule is asked when it ends.
  for (const question of ["When does the schedule end?", "What ends each run?", "What does it remember between sessions?", "What did it produce?"]) {
    await expect(title(page)).toHaveText(question);
    await next(page);
  }
  await page.getByTestId("progression-save").click();
  await expect(page.getByTestId("step-card").filter({ hasText: "Night watch" }).first().getByTestId("container-eyebrow")).toHaveText("Agent");

  // A run of an agent that is there, which started another way: just this run, so its step keeps the words and the agent stays v2.
  await openAdd(page);
  await answer(page, /^A run that started on its own/);
  await next(page);
  await answer(page, /Estate letter drafter/);
  await next(page);
  await page.getByRole("checkbox", { name: "When something happened" }).uncheck({ force: true });
  await page.getByRole("checkbox", { name: "On a schedule" }).check({ force: true });
  for (let i = 0; i < 4 && (await title(page).textContent()) !== "Did the agent change, or just this run?"; i++) await next(page);
  await expect(title(page)).toHaveText("Did the agent change, or just this run?");
  await answer(page, /^Just this run/);
  await page.screenshot({ path: test.info().outputPath("whose.png") });
  for (let i = 0; i < 4 && !(await page.getByTestId("progression-save").isVisible()); i++) await next(page);
  await page.getByTestId("progression-save").click();
  const panel = page.getByTestId("details-panel");
  // AG-07: its note stands behind the panel's last link.
  await panel.getByTestId("details-more").getByRole("button").first().click();
  await expect(panel).toContainText("Started this time: On a schedule");
  await expect(panel).toContainText("Agent 16 · v2");
  await expect(panel).toContainText("a calculation is saved in the calculator");

  // A team.
  await openAdd(page);
  await answer(page, /^A team/);
  await page.getByTestId("progression-primary").click();
  await expect(title(page)).toHaveText("Which agents are in it?");
  await expect(page.getByTestId("progression-eyebrow")).toHaveText("Add a team · Question 1 of 5");
  expect(errors).toEqual([]);
});

test("A team is switched off, not left to fail at Save, while the site has no team type", async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" })).newPage();
  await installFakeDb(page, draftSeed("iht"));
  await servePictures(page);
  await signIn(page);
  await page.goto(`/compose/${MAP_VISUALISER_BUILDS.iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 });
  await openAdd(page);
  await expect(page.getByRole("radio", { name: /^A team/ })).toBeDisabled();
  await expect(page.getByTestId("choice-row").filter({ hasText: "A team" })).toContainText("Not available yet");
  await page.screenshot({ path: test.info().outputPath("no-team.png") });
});

test("on a phone the six answers fit the sheet", async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark", hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto("/dev/kit/pages/sandbox?build=ca28&window=agent", { waitUntil: "load" });
  await expect(title(page)).toHaveText("What are you recording?", { timeout: 60_000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: test.info().outputPath("phone.png") });
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(wide).toBeLessThanOrEqual(0);
});
