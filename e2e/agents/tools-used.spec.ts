// AG-06: on the inheritance tax build, an agent's line ends "Used tools: ..." and Show calls opens them, the pictures taken beside
// `05-proposed-tile-and-panel.jpg` and `05-proposed-calls-opened.jpg`; then the connection's four parts, in the Tool window and in
// one line in the panel. The calls' targets are seeded: our readers keep names and counts only. It needs the dev server.
import { expect, test, type Page } from "@playwright/test";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

interface Node {
  id: string;
  type: string;
  title: string | null;
  payload: Record<string, unknown>;
}

const LETTER = "When a calculation is saved, draft a one-page letter that explains the figures to the client in plain English, lists each assumption, and ends with the line the compliance team requires. Never recommend an action.";

/** The fixture as a draft: its last agent with the tools an import recorded, and every prompt with tools and no targets. */
function seed() {
  const draft = draftSeed("iht") as unknown as Record<string, unknown[]>;
  const nodes = (draft.build_nodes as Node[]).map((node) => ({ ...node, payload: { ...node.payload } }));
  const agent = nodes.filter((node) => node.type === "agent_config").pop();
  if (!agent) throw new Error("no agent in the fixture");
  agent.title = "Estate letter drafter";
  Object.assign(agent.payload, {
    harness: "claude-code",
    model: "Haiku 5.5",
    system_prompt: LETTER,
    built_in_tools: ["Read", "Write"],
    tools_used: [
      { name: "Read", calls: 2, targets: ["iht-desk-calculator.html", "estates/C-0147.json"], from: "import" },
      { name: "Write", calls: 2, targets: ["letters/C-0147.md", "letters/C-0152.md"], from: "import" },
    ],
  });
  for (const prompt of nodes.filter((node) => node.type === "prompt")) prompt.payload.tools_used = [{ name: "Bash", calls: 3, from: "import" }, { name: "Agent", calls: 2, from: "import" }];
  return { db: { ...draft, build_nodes: nodes } as unknown as ReturnType<typeof draftSeed> };
}

async function openDraft(page: Page) {
  const { db } = seed();
  await installFakeDb(page, db);
  await servePictures(page);
  await signIn(page);
  await page.goto(`/compose/${MAP_VISUALISER_BUILDS.iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 });
}

test("an agent's own tools end its line, and its calls open", async ({ browser }) => {
  test.setTimeout(150_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openDraft(page);

  const card = page.locator('[data-testid="step-card"][data-kind="agent"]').filter({ hasText: "Estate letter drafter" }).first();
  await card.scrollIntoViewIfNeeded();
  await card.getByText("Estate letter drafter").first().click();
  await expect(card.getByTestId("route-line").first()).toContainText("Used tools: Read files, Write files");
  const panel = page.getByTestId("details-panel");
  await expect(panel).toContainText("Built in");
  await expect(panel).toContainText("Read files");
  await card.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 220));
  await page.waitForTimeout(400);
  await page.screenshot({ path: test.info().outputPath("05.png") });

  await card.getByRole("button", { name: "Show calls" }).click();
  await expect(card.getByTestId("call-row")).toHaveCount(4);
  await expect(card.getByTestId("calls")).toContainText("4 calls, from the imported session");
  await page.waitForTimeout(300);
  await page.screenshot({ path: test.info().outputPath("05-calls.png") });
  await card.getByRole("button", { name: "Hide calls" }).click();
  await expect(card.getByTestId("calls")).toHaveCount(0);

  // A prompt whose import kept counts only, and two delegations.
  const step = page.getByTestId("route-line").filter({ hasText: "Used tools: Shell, 2 delegated agents" }).first();
  await step.scrollIntoViewIfNeeded();
  await step.getByRole("button", { name: "Show calls" }).click();
  await expect(page.getByTestId("calls")).toContainText("3 calls, from the imported session");
  expect(errors).toEqual([]);
});

test("a connection's four parts are filled by the choice, and said in one line", async ({ browser }) => {
  test.setTimeout(150_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  await openDraft(page);
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  // TR-10: under More types, which stays open once opened.
  if ((await page.getByTestId("add-more-types").getAttribute("aria-expanded")) === "false") await page.getByTestId("add-more-types").click();
  await page.getByRole("menuitem", { name: /^Tool/ }).click();
  await page.getByRole("button", { name: /(^|, )Tool$/ }).click();
  await page.getByRole("combobox", { name: "Find a tool" }).fill("github");
  await page.keyboard.press("Enter");
  await page.getByTestId("progression-next").click();
  await page.getByRole("button", { name: "MCP server" }).click();
  await page.getByRole("radio", { name: "Remote (HTTP)" }).click();
  await page.getByRole("button", { name: "More detail" }).click();
  const parts = page.getByTestId("connection-parts");
  await expect(parts.getByRole("button", { name: /Ran at/ })).toContainText("Remote");
  await parts.getByRole("button", { name: /Signed in with/ }).click();
  await page.getByRole("menuitemradio", { name: "OAuth" }).click();
  await page.waitForTimeout(300);
  await page.getByRole("dialog").screenshot({ path: test.info().outputPath("four-parts.png") });
  for (let i = 0; i < 6 && (await page.getByTestId("progression-next").count()); i += 1) await page.getByTestId("progression-next").click();
  await expect(page.getByTestId("review-row").filter({ hasText: "MCP" })).toContainText("MCP · Remote · OAuth");
  await page.getByTestId("progression-save").click();
  await expect(page.getByTestId("details-panel")).toContainText("Signed in with");
  await expect(page.getByTestId("details-panel")).toContainText("OAuth");
});

test("on a phone the line wraps and the calls fit", async ({ browser }) => {
  test.setTimeout(150_000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark", hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await openDraft(page);
  // The first step with tools: the list draws the rest as it is scrolled.
  await page.getByRole("button", { name: "Show calls" }).first().click();
  await expect(page.getByTestId("calls")).toContainText("3 calls, from the imported session");
  await page.getByTestId("calls").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: test.info().outputPath("phone.png") });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
