// AG-03: on the inheritance tax build, "Paste its file instead" reads a Claude Code agent's file; the picture is taken beside
// `02-proposed-pasted-file.jpg`. Only what the file does not say is asked, and the panel then says where the agent came from. It
// needs the dev server.
import { expect, test, type Page } from "@playwright/test";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

const FILE = `---
name: estate-letter-drafter
description: Drafts the client letter when a
  calculation is saved
model: haiku
tools: Read, Write
---
When a calculation is saved, draft a one-page
letter that explains the figures to the client in plain English. Say what each figure means and which rule it comes from. Never recommend a course of action.`;

const title = (page: Page) => page.getByTestId("progression-title");

async function openPaste(page: Page) {
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  // TR-10: under More types, which stays open once opened.
  if ((await page.getByTestId("add-more-types").getAttribute("aria-expanded")) === "false") await page.getByTestId("add-more-types").click();
  await page.getByRole("menuitem", { name: /^Agent/ }).click();
  await page.getByRole("button", { name: "Paste its file instead" }).click();
  await expect(title(page)).toHaveText("Paste its file");
}

test("a pasted file fills the agent, asks the rest, and stays with it", async ({ browser }) => {
  test.setTimeout(200_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await installFakeDb(page, draftSeed("iht"));
  await servePictures(page);
  await signIn(page);
  await page.goto(`/compose/${MAP_VISUALISER_BUILDS.iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 });

  await openPaste(page);
  await page.getByRole("textbox", { name: "The agent's file" }).fill(FILE);
  await expect(page.getByTestId("read-from-file")).toContainText("Haiku 5.5");
  const left = await page.getByTestId("left-row").allTextContents();
  expect(left.slice(-2)).toEqual(["What starts it?", "What did it produce?"]);
  // AG-09: what it remembers, and when its schedule ends, wait for what starts it.
  await expect(page.getByText(`${left.length} to ${left.length + 2} left to answer`)).toBeVisible();
  await page.waitForTimeout(400);
  await page.getByRole("dialog").screenshot({ path: test.info().outputPath("02.png") });

  await page.getByTestId("progression-primary").click();
  // It starts on its own, so what it remembers is asked too.
  for (const question of [...left.slice(0, -1), "What does it remember between sessions?", ...left.slice(-1)]) {
    await expect(title(page)).toHaveText(question);
    if (question === "What starts it?") await page.getByRole("checkbox", { name: "When something happened" }).check({ force: true });
    await page.getByTestId("progression-next").click();
  }
  // AG-04: the review in four groups, each answer with where it came from; Answer opens its question.
  await expect(page.getByTestId("review-group").locator("visible=true").first()).toHaveAttribute("aria-label", "Setup");
  expect((await page.getByTestId("review-group").evaluateAll((groups) => groups.map((group) => group.getAttribute("aria-label")))).slice(0, 4)).toEqual(["Setup", "Work", "Access", "Output"]);
  await page.waitForTimeout(400);
  await page.getByRole("dialog").screenshot({ path: test.info().outputPath("03.png") });
  await page.getByRole("button", { name: "Answer: What did it produce?" }).click();
  await expect(title(page)).toHaveText("What did it produce?");
  await page.getByRole("checkbox", { name: "Not shared" }).check({ force: true });
  await page.waitForTimeout(400);
  await page.getByRole("dialog").screenshot({ path: test.info().outputPath("not-shared.png") });
  await page.getByTestId("progression-next").click();
  await expect(page.getByTestId("review-row").filter({ hasText: "Made" })).toContainText("Not shared");
  await page.getByTestId("progression-save").click();

  // AG-07: the file stands behind the panel's last link.
  await page.getByTestId("details-panel").getByTestId("details-more").getByRole("button").first().click();
  const source = page.getByTestId("details-panel").getByTestId("details-source");
  await expect(source).toContainText("Claude Code agent file (.claude/agents)");
  await source.getByRole("button", { name: "More detail" }).click();
  await expect(source.getByTestId("details-source-text")).toHaveText(FILE);
  await source.scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("source.png") });

  // A project's instructions are no agent: they go in as a file.
  await openPaste(page);
  await page.getByTestId("agent-file-input").setInputFiles({ name: "AGENTS.md", mimeType: "text/markdown", buffer: Buffer.from("Use tabs.") });
  await expect(page.getByText("AGENTS.md is for a whole project, not one agent.")).toBeVisible();
  await page.getByRole("dialog").screenshot({ path: test.info().outputPath("agents-md.png") });
  await page.getByRole("button", { name: "Add it as a file" }).click();
  await expect(page.getByTestId("step-card").filter({ hasText: "AGENTS.md" }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("on a phone the paste screen fits the sheet", async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark", hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto("/dev/kit/pages/sandbox?build=ca28&window=agent", { waitUntil: "load" });
  await page.getByRole("button", { name: "Paste its file instead" }).click({ timeout: 60_000 });
  await page.getByRole("textbox", { name: "The agent's file" }).fill(FILE);
  await page.waitForTimeout(500);
  await page.screenshot({ path: test.info().outputPath("phone.png") });
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(wide).toBeLessThanOrEqual(0);
});
