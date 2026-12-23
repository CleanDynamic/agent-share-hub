// AG-08: a review-and-improve team on the inheritance tax build: "How did they work together?", the picture taken beside
// `06-proposed-team.jpg`; its sentences under its tile, each editable; and the Map, which draws only what they say. It needs the
// dev server.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

type Seed = ReturnType<typeof draftSeed>;
interface Node {
  id: string;
  type: string;
  title: string | null;
  position: number;
  parent_id: string | null;
  payload: Record<string, unknown>;
}

const ids = { team: "00000000-0000-4000-8000-0000000a0801", drafter: "00000000-0000-4000-8000-0000000a0802", reviewer: "00000000-0000-4000-8000-0000000a0803" };
const LINKS = [
  { kind: "sends", from: { agent: ids.drafter }, what: "each letter", to: { agent: ids.reviewer } },
  { kind: "returns", from: { agent: ids.reviewer }, what: "rejected letters", to: { agent: ids.drafter } },
  { kind: "repeats", limit: { n: 3, of: "cycles" } },
];

/** The build with one team of two agents after everything else, saying `payload` of how they worked together. */
function withTeam(payload: Record<string, unknown>): Seed {
  const from = draftSeed("iht") as unknown as Record<string, unknown[]>;
  const nodes = from.build_nodes as Node[];
  const like = nodes.filter((node) => node.type === "agent_config").pop()!;
  const top = nodes.filter((node) => !node.parent_id).reduce((most, node) => Math.max(most, node.position), 0);
  const made = (id: string, type: string, title: string, parent_id: string | null, position: number, own: Record<string, unknown>): Node => ({ ...like, id, type, title, parent_id, position, payload: own });
  return {
    ...from,
    build_nodes: [
      ...nodes,
      made(ids.team, "team", "Client letters", like.parent_id, top + 1, payload),
      made(ids.drafter, "agent_config", "Letter drafter", ids.team, 0, { harness: "claude-code", model: "Haiku 5.5", system_prompt: "Draft the letter." }),
      made(ids.reviewer, "agent_config", "Compliance reviewer", ids.team, 1, { harness: "claude-code", model: "Opus 5.5", system_prompt: "Reject any letter that recommends an action." }),
    ],
  } as unknown as Seed;
}

async function compose(page: Page, payload: Record<string, unknown>) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await installFakeDb(page, withTeam(payload));
  await servePictures(page);
  await signIn(page);
  await page.goto(`/compose/${MAP_VISUALISER_BUILDS.iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 });
  return errors;
}

/** The List and the Map each draw again once a lazy part of the page has loaded: scroll to what is there then. */
const bring = (what: Locator) => expect(() => what.scrollIntoViewIfNeeded({ timeout: 2000 })).toPass({ timeout: 30_000 });
const card = (page: Page) => page.locator('[data-testid="step-card"][data-kind="team"]').first();
const sentences = (page: Page) => page.getByTestId("team-together").getByTestId("sentence").locator("p");

test("a team's sentences show under its tile; Edit opens them, and a chip changes one", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await compose(page, { pattern: "review", links: LINKS, output: { how: "agent", agent: ids.reviewer } });
  const under = card(page).getByTestId("team-sentences");
  await bring(under);
  await expect(under.getByRole("listitem")).toContainText(["Letter drafter sends each letter to Compliance reviewer.", "Compliance reviewer sends rejected letters back to Letter drafter.", "Stops after 3 review cycles.", "The output is Compliance reviewer's work."]);
  await page.screenshot({ path: test.info().outputPath("list.png") });
  await under.getByRole("button").first().click();
  await expect(page.getByTestId("progression-title")).toHaveText("How did they work together?");
  await expect(sentences(page)).toHaveCount(4);
  // A line you can see stands over every sentence, the first too: `06-proposed-team.jpg` measures rgb(42, 47, 43).
  expect(await page.getByTestId("sentence").evaluateAll((rows) => rows.map((row) => `${getComputedStyle(row).borderTopWidth} ${getComputedStyle(row).borderTopColor}`))).toEqual(Array(4).fill("1px rgb(42, 47, 43)"));
  await page.waitForTimeout(400);
  await page.screenshot({ path: test.info().outputPath("06.png") });

  // The limit is a chip: it opens the count, which takes any whole number.
  const limit = page.getByTestId("sentence").nth(2);
  await limit.getByTestId("sentence-chip").click();
  await limit.getByRole("textbox", { name: "Limit: number" }).fill("40");
  await expect(sentences(page).nth(2)).toContainText("40 review cycles");
  await limit.getByRole("button", { name: "Chosen during the run" }).click();
  await expect(sentences(page).nth(2)).toContainText("chosen during the run");
  await limit.getByRole("button", { name: "Done" }).click();
  // Another agent in the first one's place.
  await page.getByTestId("sentence").first().getByTestId("sentence-chip").first().click();
  await page.getByRole("menuitem", { name: "A person" }).click();
  await expect(sentences(page).first()).toContainText("A person sends each letter to");
  // "+ Add a sentence" offers plain starts.
  await page.getByRole("button", { name: "+ Add a sentence" }).click();
  await page.getByRole("menuitem").first().waitFor();
  await page.screenshot({ path: test.info().outputPath("add.png") });
  await page.keyboard.press("Escape");
  expect(errors).toEqual([]);
});

test("a phone: the layouts and the sentences fit, and an earlier pattern reads as its sentences", async ({ browser }) => {
  test.setTimeout(150_000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark", hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = await compose(page, { pattern: "review" });
  // A phone opens with the later sessions folded.
  await page.getByRole("button", { name: "Expand Session 8" }).click();
  const under = card(page).getByTestId("team-sentences");
  await bring(under);
  await expect(under.getByRole("listitem").first()).toContainText("Letter drafter sends the work to Compliance reviewer.");
  await under.getByRole("button").first().click();
  await expect(page.getByTestId("progression-title")).toHaveText("How did they work together?");
  await page.waitForTimeout(400);
  await page.screenshot({ path: test.info().outputPath("06-phone.png") });
  for (const chip of await page.getByTestId("sentence-chip").all()) expect((await chip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
  await ctx.close();
});

for (const [name, payload, words] of [
  ["review and improve", { pattern: "review", links: LINKS }, ["sends", "returns"]],
  ["nothing recorded", {}, []],
] as const) {
  test(`the Map draws what the sentences say: ${name}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await compose(page, payload);
    await page.getByRole("button", { name: "Map", exact: true }).first().click();
    await page.getByRole("button", { name: "Create a map" }).click();
    const view = page.getByRole("radio", { name: "Architecture" });
    if (words.length === 0) {
      // Nothing to connect, and nothing else that view is for: the Map is the sessions' alone.
      await expect(page.getByRole("button", { name: "Create a map" })).toHaveCount(0);
      await page.waitForTimeout(1000);
    }
    if (await view.count() === 0 && words.length === 0) return expect(errors).toEqual([]);
    await view.click();
    await bring(page.getByText("Compliance reviewer").first());
    const drawn = page.getByTestId("team-connection");
    await expect(drawn).toHaveCount(words.length);
    for (const word of words) await expect(page.getByText(word, { exact: true }).first()).toBeAttached();
    await page.waitForTimeout(400);
    await page.screenshot({ path: test.info().outputPath("map.png") });
    expect(errors).toEqual([]);
  });
}

test("an agent added in the team's window joins its sentences once it is saved", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await compose(page, { pattern: "sequential" });
  await bring(card(page).getByTestId("team-sentences"));
  await card(page).getByTestId("team-sentences").getByRole("button").first().click();
  const title = page.getByTestId("progression-title");
  await expect(title).toHaveText("How did they work together?");
  await page.getByTestId("progression-back").click();
  await expect(title).toHaveText("Which agents are in it?");
  await page.getByRole("button", { name: "Add an agent" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Editor");
  for (let i = 0; i < 12 && !(await page.getByTestId("progression-review").isVisible()); i++) await page.getByTestId("progression-next").click();
  await page.getByTestId("progression-save").click();
  await expect(title).toHaveText("Which agents are in it?");
  for (let i = 0; i < 8 && !(await page.getByTestId("progression-review").isVisible()); i++) await page.getByTestId("progression-next").click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(card(page).getByTestId("team-sentences").getByRole("listitem")).toContainText(["Letter drafter sends the work to Compliance reviewer.", "Compliance reviewer sends the work to Editor."], { timeout: 30_000 });
  expect(errors).toEqual([]);
});
