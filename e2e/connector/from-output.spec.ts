// RE-10 Part 4: a build made from something finished, from Drafts to a reader's copy, for each of RE-00's three projects. The tool's
// part was played by the real connector and the real SQL (supabase/tests/local/re10-record.ts), and is replayed here: that script is
// where four agents take four passes, a missing exact value stops the draft and a read-through finds one more thing. Here a person starts
// it, answers it, opens it, posts it, and someone signed out reads it. Frames go to test-results/connector/.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";

import { judge, type Planted } from "../../scripts/judge-breakdown";
import { installBreakdownWorld, type BreakdownWorld, type Recorded } from "./support/breakdownWorld";
import { CONNECTOR_NOW } from "./support/connectorWorld";

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const OUT = "test-results/connector";
const START = "Make a build from something finished";
const KEPT = "Kept back. Readers see that part is private.";
const FIXTURES = "e2e/connector/fixtures/from-output";
const json = (path: string): Any => JSON.parse(readFileSync(path, "utf8"));

/** What someone signed out copies: a prompt step, by its key in the document, and what each project hands over to be used as it is. */
const PROJECTS = [
  { name: "invoice-tool", prompt: "reader-2", agent: "The invoice reader" },
  { name: "inbox-workflow", prompt: "flow-2", agent: "The sorter" },
  { name: "brief-writer", prompt: "first-1", agent: "client-brief" },
] as const;

interface Opened { page: Page; world: BreakdownWorld; asked: string[]; answered: string[] }
async function open(browser: Browser, path: string, options: { width?: number; world: Parameters<typeof installBreakdownWorld>[1]; run: (at: Opened) => Promise<void> }): Promise<void> {
  const { width = 1440 } = options;
  const phone = width < 700;
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
  const errors: string[] = [];
  const asked: string[] = [];
  const answered: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
  page.on("request", (request) => asked.push(request.url()));
  page.on("response", (response) => {
    if (/\/(rest|functions)\/v1\//.test(response.url())) response.text().then((text) => answered.push(text), () => undefined);
  });
  const world = await installBreakdownWorld(page, options.world);
  await page.clock.setFixedTime(new Date(CONNECTOR_NOW));
  await page.goto(path, { waitUntil: "load" });
  await options.run({ page, world, asked, answered });
  expect(errors).toEqual([]);
  await ctx.close();
}
const copied = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

for (const { name, prompt, agent } of PROJECTS) {
  test(`${name}: from Drafts to a reader's copy`, async ({ browser }) => {
    test.setTimeout(240_000);
    const recorded = json(`${FIXTURES}/${name}/recorded.json`);
    const planted: Planted = json(`${FIXTURES}/${name}/planted.json`);
    const at = (when: string): Recorded["state"] => {
      const { row, units, details, questions, passes } = recorded.story.find((one: Any) => one.at === when);
      return { row, units, details, questions, passes };
    };
    const none = { builds: [], build_nodes: [], build_sessions: [], composed_drafts: [] };
    const told = { state: at("asked"), rows: none, line: null };
    const drafted: Recorded = { state: at("drafted"), rows: recorded.rows, line: recorded.composed_line };
    const build = recorded.rows.builds[0];
    const titles = Object.values(build.making.sessions_meta as Record<string, Any>).map((meta) => meta.title as string);
    const nodes: Any[] = recorded.rows.build_nodes;
    const shot = (page: Page, what: string) => page.screenshot({ path: `${OUT}/re10-${name}-${what}.png` });

    await test.step("the document holds every exact planted detail, and nothing it mustn't", () => {
      const doc = json(name === "invoice-tool" ? "supabase/functions/_shared/format/examples/from-output.json" : `${FIXTURES}/${name}/document.json`);
      const { details, leaked } = judge(planted, doc);
      expect(details.filter((d) => d.exact && !d.found).map((d) => d.key)).toEqual([]);
      expect(leaked).toEqual([]);
    });

    await test.step("1 the builder starts from Drafts, and the project's list shows there", async () => {
      await open(browser, "/drafts", { world: { recorded: { ...told, state: at("listed") } }, run: async ({ page }) => {
        await page.getByRole("button", { name: START }).click({ timeout: 60_000 });
        const panel = page.getByTestId("start-from-finished");
        await panel.getByLabel("What did you make?").fill(build.title);
        await panel.getByRole("button", { name: "On this computer" }).click();
        await expect(panel.getByTestId("request-text").first()).toHaveText(`/openbuilds make ${build.title}`);
        await page.keyboard.press("Escape");
        await expect(page.getByTestId("breakdown-row")).toBeVisible();
      } });
    });

    await test.step("3 two questions answered from a phone, and one agent kept back", async () => {
      await open(browser, `/drafts?breakdown=${recorded.breakdown_id}`, { width: 390, world: { recorded: told }, run: async ({ page, world }) => {
        await expect(page.getByRole("heading", { name: "3 questions" })).toBeVisible({ timeout: 60_000 });
        const card = (n: number) => page.getByTestId("breakdown-question").filter({ hasText: world.state.questions[n].text as string });
        await card(0).getByRole("button", { name: "Yes" }).click();
        await expect(card(0)).toContainText("You said: Yes.");
        await card(1).getByLabel("Your answer").fill(recorded.builder[1].answers[0].answer);
        await card(1).getByRole("button", { name: "Save answer" }).click();
        await expect(card(1)).toContainText("You said:");
        const label = (recorded.agent as string).replaceAll("-", " ");
        const piece = page.getByTestId("breakdown-piece").filter({ hasText: new RegExp(label, "i") });
        await piece.getByRole("button", { name: "Keep back" }).click();
        await expect(piece).toContainText(KEPT);
        await expect(page.getByText(/not read for yet/)).toHaveCount(0);
        await shot(page, "phone");
        // The page sends what the recording was made with.
        const sent = world.calls.filter((c) => c.fn === "record_findings").map((c) => c.args._findings);
        expect(sent).toEqual(recorded.builder);
        expect(world.state.details).toEqual(at("answered").details);
      } });
    });

    const { quoted_prompts: quoted, written_prompts: written } = recorded.composed_line;
    const line = `Composed with Claude · ${quoted ? `${quoted} prompt${quoted === 1 ? "" : "s"} quoted, ${written}` : written === 1 ? "prompt" : "prompts"} written from the output`;
    let posted: Recorded | null = null;
    await test.step("7 the draft opens whole; a step is edited, words are written, and Post is pressed", async () => {
      await open(browser, `/compose/${build.id}`, { world: { recorded: drafted }, run: async ({ page, world }) => {
        await expect(page.getByTestId("sandbox-build-head-row")).toBeVisible({ timeout: 60_000 });
        await expect(page.getByTestId("composed-values")).toContainText("written from the output", { timeout: 30_000 });
        await expect(page.getByRole("link", { name: "Open the breakdown" })).toBeVisible();
        await expect(page.getByText("Being written")).toHaveCount(0);
        for (const title of titles) await expect(page.getByText(title, { exact: true }).or(page.locator(`input[value="${title}"]`)).first()).toBeAttached();
        await expect(page.getByText("Choose harness")).toHaveCount(0);
        await expect(page.getByText("No sessions yet")).toHaveCount(0);
        await shot(page, "draft");
        // A Check's own words, changed by hand.
        const check = nodes.find((n) => n.type === "eval_run");
        await page.locator(`[data-node-id="${check.id}"]`).first().click();
        const panel = page.getByTestId("details-panel");
        await panel.getByRole("button", { name: /^Edit/ }).first().click();
        const dialog = page.getByRole("dialog");
        const box = dialog.getByRole("textbox").first();
        await box.fill(`${await box.inputValue()} Look twice.`);
        await dialog.getByRole("button", { name: /^(Done|Save)$/ }).first().click();
        await expect.poll(() => JSON.stringify(world.db.tables.get("build_nodes")!.find((n) => n.id === check.id))).toContain("Look twice.");

        const words = page.locator("[data-testid='post-words'] [contenteditable='true']").first();
        if (!(await words.isVisible())) await page.getByTestId("sandbox-tabs").getByRole("button", { name: "Post", exact: true }).click();
        await words.click();
        await page.keyboard.type("I made this for us. Here is how to make your own.");
        await expect.poll(() => JSON.stringify([...world.db.tables.values()]), { timeout: 20_000 }).toContain("Here is how to make your own");
        await shot(page, "post");
        await page.getByTestId("sandbox-tabrow").getByRole("button", { name: "Post", exact: true }).last().click();
        const confirm = page.getByTestId("confirm-publish");
        const list = page.getByTestId("checklist-publish");
        await confirm.or(list).first().waitFor();
        if (await list.isVisible()) await list.click();
        await confirm.click();
        const stored = () => world.db.tables.get("builds")!.find((row) => row.id === build.id)!;
        await expect.poll(() => stored().status, { timeout: 30_000 }).toBe("published");
        const now = (table: string) => structuredClone(world.db.tables.get(table) ?? []);
        posted = { ...drafted, rows: Object.fromEntries(["builds", "build_nodes", "build_sessions", "composed_drafts", "content_items"].map((t) => [t, now(t)])) };
      } });
    });

    await test.step("8 signed out: nothing of the breakdown, and all of a prompt and an agent to copy", async () => {
      await open(browser, `/b2/${build.slug}`, { world: { recorded: posted!, signedOut: true }, run: async ({ page, asked, answered }) => {
        await expect(page.getByTestId("build-composed-line")).toHaveText(line, { timeout: 60_000 });
        for (const title of titles) await expect(page.getByText(title).first()).toBeAttached();
        await expect(page.getByText(/No harness chosen|No sessions yet|undefined|Invalid Date/)).toHaveCount(0);
        await shot(page, "read");
        const session = page.getByTestId("session-facts");
        const openStep = async (id: string) => {
          const step = page.locator(`[data-node-id="${id}"]`).first();
          for (let n = 0; n < (await session.count()) && !(await step.isVisible()); n += 1) await session.nth(n).click();
          await step.scrollIntoViewIfNeeded();
          await step.focus();
          await page.keyboard.press("Enter");
        };
        const asks = nodes.find((n) => n.source_ref?.composed?.key === prompt);
        await openStep(asks.id);
        await page.getByRole("button", { name: /^Copy/ }).first().click({ timeout: 30_000 });
        await expect.poll(() => copied(page)).toContain(asks.payload.text);
        await shot(page, "step");
        await page.keyboard.press("Escape");
        // It fades before it goes, and holds the focus until then.
        await expect(page.getByTestId("step-viewer")).toHaveCount(0);

        const it = nodes.find((n) => n.title === agent);
        const instructions = it.payload.system_prompt ?? it.payload.text;
        expect(instructions, agent).toBeTruthy();
        await openStep(it.id);
        await page.getByRole("button", { name: /^Copy/ }).first().click({ timeout: 30_000 });
        await expect.poll(() => copied(page)).toContain(instructions);
        await shot(page, "agent");

        expect(asked.filter((url) => /\/(rest|functions)\/v1\/[^?]*breakdown/i.test(url))).toEqual([]);
        const all = `${answered.join("\n")}\n${await page.locator("body").innerText()}`;
        const paths = at("drafted").units.map((u) => u.name as string).filter((path) => path.includes("/"));
        const never = [
          ...planted.must_not_appear.map((one) => one.value), ...paths, recorded.agent, "read-through", "read_through", "worked_from",
          ...at("drafted").questions.flatMap((q) => [q.text as string, q.answer as string]), "fresh agent", "Kept back by the builder",
        ];
        expect(never.filter((one) => all.includes(one))).toEqual([]);
      } });
    });
  });
}
