// AG-09 Part 5: four agents recorded by clicking, on the inheritance tax build as a draft: one from its pasted Claude Code file, one
// that runs on a schedule, a subagent inside a step, and a review-and-improve team. The build is then posted and each is read on the
// build page. Every question each path asks is written down beside the count its first screen gives, and the reference pictures are
// taken again on what was recorded; `AG_SHEET=1` writes them as contact sheets to design/audits/ag/pictures/. It needs the dev server.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";
import { contactSheet } from "../tile-rule/sheet";

const BUILD = MAP_VISUALISER_BUILDS.iht.build;
const PICTURES = "design/reference/agents/pictures";
const FILE = `---
name: estate-letter-checker
description: Checks each client letter before it is sent
model: haiku
tools: Read, Write
---
Check each letter against its calculation. Never recommend a course of action.`;

type Report = Record<string, { count: string; asked: string[] }>;
type Answers = Record<string, () => Promise<unknown>>;

const title = (page: Page) => page.getByTestId("progression-title").locator("visible=true").first();
const dialog = (page: Page) => page.getByRole("dialog").last();
const tick = (page: Page, name: string) => page.getByRole("checkbox", { name, exact: true }).check({ force: true });
const card = (page: Page, text: string) => page.getByTestId("step-card").filter({ hasText: text }).first();

async function openAdd(page: Page) {
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  // TR-10: under More types, which stays open once opened.
  if ((await page.getByTestId("add-more-types").getAttribute("aria-expanded")) === "false") await page.getByTestId("add-more-types").click();
  await page.getByRole("menuitem", { name: /^Agent/ }).click();
  await expect(title(page)).toHaveText("What are you recording?");
}

/** Picks what is being recorded; the count its row gives. */
async function pick(page: Page, name: RegExp): Promise<string> {
  await page.getByRole("radio", { name }).check({ force: true });
  const row = page.getByTestId("choice-row").filter({ has: page.getByRole("radio", { name }) });
  return /\d+(?: or \d+)? questions?/.exec((await row.textContent()) ?? "")?.[0] ?? "";
}

/** Answers each question as it is asked, to the review; the questions in order. */
async function through(page: Page, answers: Answers): Promise<string[]> {
  const asked: string[] = [];
  const review = page.getByTestId("progression-review").locator("visible=true");
  for (let i = 0; i < 14 && (await review.count()) === 0; i++) {
    const question = (await title(page).textContent()) ?? "";
    asked.push(question);
    await answers[question]?.();
    await page.getByTestId("progression-next").locator("visible=true").last().click();
    await expect(async () => expect((await review.count()) > 0 || (await title(page).textContent()) !== question).toBe(true)).toPass({ timeout: 5000 });
  }
  await expect(review.first()).toBeVisible();
  for (const question of Object.keys(answers)) expect(asked).toContain(question);
  return asked;
}

/** On from the first screen: Next, or the path's own button where another window takes over. */
const start = (page: Page) => page.getByTestId("progression-next").or(page.getByTestId("progression-primary")).locator("visible=true").last().click();
const save = (page: Page) => page.getByTestId("progression-save").locator("visible=true").last().click();

/** The composer on the build as a draft, with teams switched on. */
async function compose(browser: Browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const seed = draftSeed("iht");
  const types = seed.node_types as Record<string, unknown>[];
  const db = await installFakeDb(page, { ...seed, node_types: [...types, { ...types[0], key: "team", label: "Team", is_active: true }] });
  await servePictures(page);
  await signIn(page);
  await page.goto(`/compose/${BUILD.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 });
  return { ctx, page, errors, db };
}

/** Writes the questions down; each path asked as many as its first screen said. */
function counted(report: Report) {
  writeFileSync(test.info().outputPath("questions.json"), JSON.stringify(report, null, 2));
  for (const [path, { count, asked }] of Object.entries(report)) {
    const [least, most] = [...count.matchAll(/\d+/g)].map((m) => Number(m[0]));
    expect(asked.length, path).toBeGreaterThanOrEqual(least);
    expect(asked.length, path).toBeLessThanOrEqual(most ?? least);
  }
}

test("four agents recorded by clicking, posted, and read on the build page", async ({ browser }) => {
  test.setTimeout(400_000);
  const out = (name: string) => test.info().outputPath(`${name}.png`);
  const shot = (page: Page, name: string) => page.screenshot({ path: out(name) });
  const { ctx, page, errors, db } = await compose(browser);
  const report: Report = {};

  await test.step("an agent from its pasted Claude Code file", async () => {
    await openAdd(page);
    await pick(page, /^An agent I made/);
    await page.waitForTimeout(300);
    await dialog(page).screenshot({ path: out("01") });
    await page.getByRole("button", { name: "Paste its file instead" }).click();
    await page.getByRole("textbox", { name: "The agent's file" }).fill(FILE);
    await expect(page.getByTestId("read-from-file")).toContainText("Haiku 5.5");
    const left = await page.getByTestId("left-row").allTextContents();
    const count = `${left.length} to ${left.length + 2} left to answer`;
    await expect(page.getByText(count)).toBeVisible();
    await page.waitForTimeout(300);
    await dialog(page).screenshot({ path: out("02") });
    await page.getByTestId("progression-primary").click();
    const asked = await through(page, {
      "What starts it?": () => tick(page, "When I asked"),
      "What could it do without asking?": async () => {
        await page.waitForTimeout(300);
        await dialog(page).screenshot({ path: out("04") });
      },
    });
    // Only what the file does not say, in the order the list gave.
    expect(asked).toEqual(left);
    // Nothing runs it on a schedule, so its end is never asked.
    expect(asked).not.toContain("When does the schedule end?");
    report["An agent I made, its file pasted"] = { count, asked };
    await page.waitForTimeout(300);
    await dialog(page).screenshot({ path: out("03") });
    await save(page);
    await expect(card(page, "Estate letter checker")).toBeVisible();
  });

  await test.step("a scheduled agent", async () => {
    await openAdd(page);
    const count = await pick(page, /^A run that started on its own/);
    await start(page);
    const asked = await through(page, {
      "Which agent was it?": async () => {
        await page.getByRole("radio", { name: /^A new agent/ }).check({ force: true });
        await page.getByRole("textbox", { name: "Name" }).fill("Threshold watch");
      },
      "What starts it?": async () => {
        await tick(page, "On a schedule");
        await page.getByRole("textbox", { name: "Schedule" }).fill("Weekdays 07:30");
      },
      "When does the schedule end?": async () => {
        await page.getByRole("radio", { name: "On a date" }).check({ force: true });
        await page.getByRole("textbox", { name: "The date" }).fill("31 January 2027");
        await shot(page, "schedule-ends");
      },
      "What ends each run?": async () => {
        await tick(page, "A condition is met");
        await page.getByRole("textbox", { name: "The condition" }).fill("every threshold is checked");
        await tick(page, "A limit is reached");
        await page.getByRole("textbox", { name: /^At most: number of/ }).fill("40");
        await page.getByRole("button", { name: /^What the limit counts/ }).click();
        await page.getByRole("menuitemradio", { name: "minutes" }).click();
        await page.waitForTimeout(300);
        await shot(page, "ends-each-run");
      },
    });
    report["A run that started on its own"] = { count, asked };
    await save(page);
    await expect(card(page, "Threshold watch")).toBeVisible();
  });

  await test.step("a subagent inside a step", async () => {
    await openAdd(page);
    const count = await pick(page, /^Work an agent did inside a step/);
    await start(page);
    const asked = await through(page, {
      "Which step?": async () => {
        await page.getByRole("button", { name: "Step", exact: true }).click();
        await page.getByRole("menuitemradio", { name: /^Step 2 ·|^2 ·/ }).click();
      },
      "What was it asked, and what came back?": async () => {
        await page.getByRole("textbox", { name: "What it was asked" }).fill("Check the 2026 thresholds against the Budget");
        await page.getByRole("textbox", { name: "What it returned" }).fill("Two were out of date");
      },
    });
    report["Work an agent did inside a step"] = { count, asked };
    await save(page);
    await expect(card(page, "Check the 2026 thresholds against the Budget")).toContainText("Two were out of date");
  });

  await test.step("a review-and-improve team", async () => {
    await openAdd(page);
    const count = await pick(page, /^A team/);
    await start(page);
    await expect(title(page)).toHaveText("Which agents are in it?");
    await page.getByRole("textbox", { name: "Name" }).fill("Client letters");
    for (const name of ["Letter drafter", "Compliance reviewer"]) {
      await page.getByRole("button", { name: "Add an agent" }).click();
      await page.getByRole("textbox", { name: "Name" }).locator("visible=true").last().fill(name);
      await through(page, {});
      await save(page);
      await expect(title(page)).toHaveText("Which agents are in it?");
      await expect(dialog(page)).toContainText(name);
    }
    const asked = await through(page, {
      "How did they work together?": async () => {
        await page.getByRole("button", { name: "Review and improve" }).click();
        await expect(page.getByTestId("sentence").filter({ hasText: "back to" })).toHaveCount(1);
        const limit = page.getByTestId("sentence").filter({ hasText: "This repeats until" });
        await limit.getByTestId("sentence-chip").click();
        await limit.getByRole("textbox", { name: "Limit: number" }).fill("3");
        await limit.getByRole("button", { name: "Done" }).click();
        await page.waitForTimeout(300);
        await dialog(page).screenshot({ path: out("06") });
      },
    });
    report["A team"] = { count, asked };
    await save(page);
    await expect(card(page, "Client letters").getByTestId("team-sentences")).toContainText("stops after 3 review cycles.");
  });

  await test.step("the tile and its panel", async () => {
    const tile = card(page, "Threshold watch");
    await tile.scrollIntoViewIfNeeded();
    await tile.getByText("Threshold watch").first().click();
    await expect(page.getByTestId("details-panel")).toContainText("Threshold watch");
    await tile.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 220));
    await page.waitForTimeout(400);
    await shot(page, "05");
  });

  counted(report);

  await test.step("posted", async () => {
    await page.getByRole("button", { name: "Post", exact: true }).first().click();
    const confirm = page.getByTestId("confirm-publish");
    const check = page.getByTestId("checklist-publish");
    await confirm.or(check).first().waitFor();
    await shot(page, "post");
    if (await check.isVisible()) await check.click();
    await confirm.click();
    await expect.poll(() => (db.tables.get("builds") ?? []).find((row) => row.id === BUILD.id)?.status, { timeout: 30_000 }).toBe("published");
  });

  await test.step("the build page", async () => {
    await page.goto(`/b2/${BUILD.slug}`, { waitUntil: "load" });
    // It opens with its sessions folded.
    for (const session of [1, 8]) await page.getByRole("button", { name: `Expand Session ${session}` }).click({ timeout: 60_000 });
    const read = async (name: string, says: (string | RegExp)[], file: string) => {
      const step = page.getByRole("group", { name: new RegExp(`Step \\d+: ${name}`) }).first();
      await expect(() => step.getByRole("button", { name: /^Open (agent|team)/ }).first().click({ timeout: 3000 })).toPass({ timeout: 20_000 });
      const body = page.getByTestId("part-body");
      for (const said of says) await expect(body).toContainText(said);
      await expect(body).not.toContainText(/not recorded/i);
      await page.waitForTimeout(400);
      await shot(page, file);
      await page.keyboard.press("Escape");
      await expect(body).toHaveCount(0);
    };
    await read("Estate letter checker", ["Claude Code", "Haiku 5.5", "Show the instructions", "Copy instructions", "Copy setup", "Made from the recorded details. Not the builder's original."], "page-pasted");
    await read("Threshold watch", ["Weekdays 07:30", "31 January 2027", /every threshold is checked, at most 40 minutes/], "page-scheduled");
    // A team says how its agents worked together on its tile.
    const team = page.getByRole("group", { name: /Step \d+: Client letters/ });
    await expect(team.getByRole("listitem")).toContainText(["Letter drafter", "Compliance reviewer", "Letter drafter sends the work to Compliance reviewer.", "Compliance reviewer sends rejected work back to Letter drafter.", "stops after 3 review cycles."]);
    await team.scrollIntoViewIfNeeded();
    await shot(page, "page-team");
    const inside = page.getByText("Check the 2026 thresholds against the Budget").first();
    await inside.scrollIntoViewIfNeeded();
    await expect(inside).toBeVisible();
    await shot(page, "page-inside");
  });
  expect(errors).toEqual([]);

  // The reference pictures again, each beside the one it is held to.
  const sheets = process.env.AG_SHEET === "1" ? "design/audits/ag/pictures" : test.info().outputPath("sheets");
  mkdirSync(sheets, { recursive: true });
  for (const [frame, picture] of [
    ["01", "01-proposed-what-are-you-recording"],
    ["02", "02-proposed-pasted-file"],
    ["03", "03-proposed-review"],
    ["04", "04-proposed-approvals"],
    ["05", "05-proposed-tile-and-panel"],
    ["06", "06-proposed-team"],
  ]) await contactSheet(browser, { frame: out(frame), picture: `${PICTURES}/${picture}.jpg`, out: `${sheets}/10-walk-${frame}.jpg`, label: picture });
  await ctx.close();
});

for (const [name, pattern, answers] of [
  ["An agent I made", /^An agent I made/, (page: Page): Answers => ({ "What is it called, and what is it for?": () => page.getByRole("textbox", { name: "Name" }).fill("Night watch") })],
  ["An agent I used", /^An agent I used/, (page: Page): Answers => ({ "What was it called, and what did it do?": () => page.getByRole("textbox", { name: "Name" }).fill("Night watch") })],
  ["A change to an agent", /^A change to an agent/, (page: Page): Answers => ({
    "Which agent?": () => page.getByRole("radio", { name: /Estate letter drafter/ }).first().check({ force: true }),
    "What changed?": async () => {
      await tick(page, "Its instructions");
      await page.getByRole("textbox", { name: "System instructions", exact: true }).fill("Draft a one-page letter. Never recommend.");
    },
  })],
] as const) {
  test(`${name}: as many questions as its first screen says`, async ({ browser }) => {
    test.setTimeout(150_000);
    const { ctx, page, errors } = await compose(browser);
    await openAdd(page);
    const count = await pick(page, pattern);
    await start(page);
    counted({ [name]: { count, asked: await through(page, answers(page)) } });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
