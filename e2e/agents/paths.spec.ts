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
  await page.getByRole("menuitem", { name: /^Agent/ }).click();
  await expect(title(page)).toHaveText("What are you recording?");
}

test("What are you recording? picks the questions, and each path saves where it says", async ({ browser }) => {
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
  expect(await top("review-row", "What changed?")).toBeLessThan(await top("aside-row", "Which step changed it?"));
  await page.getByTestId("progression-save").click();
  const agent = page.getByTestId("step-card").filter({ hasText: "Estate letter drafter" }).first();
  await expect(agent.getByTestId("container-eyebrow")).toHaveText("Agent · v2 · Haiku 5.5");

  // A run that started on its own, by a new agent: no model was asked, so none is said.
  await openAdd(page);
  await answer(page, /^A run that started on its own/);
  await next(page);
  await answer(page, /^A new agent/);
  await page.getByRole("textbox", { name: "Name" }).fill("Night watch");
  await next(page);
  await page.getByRole("checkbox", { name: "On a schedule" }).check({ force: true });
  await next(page);
  await next(page);
  await next(page);
  await page.getByTestId("progression-save").click();
  await expect(page.getByTestId("step-card").filter({ hasText: "Night watch" }).first().getByTestId("container-eyebrow")).toHaveText("Agent");

  // A team.
  await openAdd(page);
  await answer(page, /^A team/);
  await page.getByTestId("progression-primary").click();
  await expect(title(page)).toHaveText("Which agents are in it?");
  await expect(page.getByTestId("progression-eyebrow")).toHaveText("Add a team · Question 1 of 5");
  expect(errors).toEqual([]);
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
