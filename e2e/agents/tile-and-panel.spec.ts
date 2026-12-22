// AG-07: an agent on the inheritance tax build: its line under its title and its panel's four blocks, the picture taken beside
// `05-proposed-tile-and-panel.jpg`; then its window on the build page, on a desktop and a phone. It needs the dev server.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS, seedFor } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

type Seed = ReturnType<typeof draftSeed>;
interface Node {
  id: string;
  type: string;
  title: string | null;
  payload: Record<string, unknown>;
}

const LETTER = "When a calculation is saved, draft a one-page letter that explains the figures to the client in plain English, lists each assumption, and ends with the line the compliance team requires. Never recommend an action.";

/** The build with its last agent's answers and where each came from. */
function withLetterDrafter(base: Seed, more: object = {}): { db: Seed; agent: string } {
  const from = base as unknown as Record<string, unknown[]>;
  const nodes = (from.build_nodes as Node[]).map((node) => ({ ...node, payload: { ...node.payload } }));
  const agent = nodes.filter((node) => node.type === "agent_config").pop();
  if (!agent) throw new Error("no agent in the fixture");
  agent.title = "Estate letter drafter";
  Object.assign(agent.payload, {
    harness: "claude-code",
    model: "Haiku 5.5",
    system_prompt: LETTER,
    built_in_tools: ["Read", "Write"],
    starts: [{ on: "event", detail: "a calculation is saved" }],
    tools_used: [
      { name: "Read", calls: 2, targets: ["iht-desk-calculator.html", "estates/C-0147.json"], from: "import" },
      { name: "Write", calls: 2, targets: ["letters/C-0147.md", "letters/C-0152.md"], from: "import" },
    ],
    memory: "Past letters",
    answer_from: { harness: { from: "session", session: 8 }, model: { from: "file" }, starts: { from: "you" } },
    ...more,
  });
  return { db: { ...from, build_nodes: nodes } as unknown as Seed, agent: agent.id };
}

async function watch(browser: Browser, phone = false) {
  const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, colorScheme: "dark", hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return { page, errors };
}

const blocks = (page: Page, id: string) => page.getByTestId(id).evaluateAll((all) => all.map((one) => one.getAttribute("data-section")));

test("the tile says what it ran in and on; the panel is four blocks and one link", async ({ browser }) => {
  test.setTimeout(150_000);
  const { page, errors } = await watch(browser);
  await installFakeDb(page, withLetterDrafter(draftSeed("iht")).db);
  await servePictures(page);
  await signIn(page);
  await page.goto(`/compose/${MAP_VISUALISER_BUILDS.iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 });

  const card = page.locator('[data-testid="step-card"][data-kind="agent"]').filter({ hasText: "Estate letter drafter" }).first();
  await card.scrollIntoViewIfNeeded();
  await card.getByText("Estate letter drafter").first().click();
  await expect(card.getByTestId("container-eyebrow")).toHaveText("Agent");
  await expect(card.getByTestId("route-line").first()).toHaveText(/Claude Code.*Haiku 5\.5 *· Used tools: Read files, Write files.*Show calls/);

  const panel = page.getByTestId("details-panel");
  await expect(panel.getByTestId("details-more")).toBeVisible();
  expect(await blocks(page, "details-section")).toEqual(["setup", "access", "work", "output"]);
  await expect(panel).toContainText("From Session 8");
  await expect(panel).toContainText("From the file");
  await expect(panel).toContainText("You said");
  await expect(panel.getByTestId("details-output")).toContainText("Not recorded");
  await expect(panel.getByTestId("details-more")).toContainText(/\d+ more: .*memory/);
  await card.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 220));
  await page.waitForTimeout(400);
  await page.screenshot({ path: test.info().outputPath("05.png") });

  await panel.getByRole("button", { name: "Show the instructions" }).click();
  await expect(panel.getByTestId("panel-instructions")).toHaveText(LETTER);
  await panel.getByRole("button", { name: "Hide the instructions" }).click();
  await panel.getByTestId("details-output").getByRole("button", { name: "Answer" }).click();
  await expect(page.getByTestId("progression-title").locator("visible=true").first()).toHaveText("What did it produce?");
  expect(errors).toEqual([]);
});

for (const phone of [false, true]) {
  test(`a reader's window has the same blocks, and nothing to answer (${phone ? "phone" : "desktop"})`, async ({ browser }) => {
    test.setTimeout(150_000);
    const { page, errors } = await watch(browser, phone);
    const { db, agent } = withLetterDrafter(seedFor("iht") as unknown as Seed, { answer_state: { output: "not_shared" } });
    await installFakeDb(page, db);
    await servePictures(page);
    await page.goto(`/b2/${MAP_VISUALISER_BUILDS.iht.build.slug}#node-${agent}`, { waitUntil: "load" });
    const tile = page.getByRole("group", { name: "Step 16: Estate letter drafter" });
    await expect(() => (phone ? tile.getByText("Estate letter drafter").first() : tile.getByRole("button", { name: "Open agent" })).click({ timeout: 3000 })).toPass({ timeout: 60_000 });
    const body = page.getByTestId("part-body");
    await body.waitFor({ timeout: 20_000 });
    expect(await blocks(page, "agent-block")).toEqual(["setup", "work", "output"]);
    await expect(body).toContainText("The builder said");
    await expect(body.getByTestId("details-output")).toHaveText("Not shared");
    await expect(body).not.toContainText(/not recorded/i);
    await expect(body.getByRole("button", { name: "Answer" })).toHaveCount(0);
    await expect(body.getByTestId("agent-more")).toContainText(/memory/);
    await page.waitForTimeout(400);
    await page.screenshot({ path: test.info().outputPath("window.png") });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}
