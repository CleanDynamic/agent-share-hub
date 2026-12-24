// RT-11 Part 2: five of the real cases (src/lib/build/realCases.ts) built in the composer by clicking, from a draft with nothing in
// it, then posted, and read on the build page, which draws each route. The other cases are built in realCases.build.test.ts. The
// pictures go to design/audits/rt/pictures/. It needs the dev server.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

const OUT = "design/audits/rt/pictures";
const { iht } = MAP_VISUALISER_BUILDS;

/** The config a maker copies from Blender MCP's own page, with a made-up key. */
const CONFIG = `{ "mcpServers": { "Blender MCP": { "command": "uvx", "args": ["blender-mcp"], "env": { "BLENDER_TOKEN": "made-up-value-1234567890" } } } }`;

/** The draft with its post, and no session or step. */
function emptyDraft() {
  const seed = draftSeed("iht");
  return { ...seed, build_nodes: [], build_sessions: [], builds: (seed.builds as Record<string, unknown>[]).map((row) => ({ ...row, making: {} })) };
}

const lastSession = (page: Page) => page.getByTestId("session-head").last();
const promptBox = (page: Page) => page.getByPlaceholder("Add a prompt to this session").last();
const card = (page: Page, text: string) => page.getByTestId("step-card").filter({ hasText: text }).first();

/** Pick by typing in the picker that is open. */
async function type(page: Page, name: string) {
  await page.keyboard.type(name);
  await expect(page.getByRole("option", { name }).first()).toBeVisible();
  await page.keyboard.press("Enter");
}

async function addSession(page: Page, harness: string) {
  const had = await page.getByTestId("session-head").count();
  if (had === 0) await page.getByRole("button", { name: "New empty session" }).click();
  else {
    await page.getByRole("button", { name: "Add session" }).click();
    await page.getByText("Start a new session").click();
  }
  await expect(page.getByTestId("session-head")).toHaveCount(had + 1);
  await lastSession(page).getByRole("button", { name: /^Choose harness/ }).click();
  await type(page, harness);
  await expect(lastSession(page)).toContainText(harness);
}

/** A prompt in the last session; `model` is picked beside it. */
async function addPrompt(page: Page, text: string, model?: string) {
  // The box follows the step that is selected, so Add step > Prompt asks for it in this session.
  await page.getByRole("button", { name: "Add step" }).last().click();
  await page.getByRole("menuitem", { name: /^Prompt/ }).first().click();
  await expect(lastSession(page).locator("xpath=following::textarea[@placeholder='Add a prompt to this session']")).toHaveCount(1);
  await promptBox(page).fill(text);
  const box = promptBox(page).locator("xpath=ancestor::*[.//button[normalize-space()='Add']][1]");
  if (model) {
    await box.getByRole("button", { name: /^model/ }).click();
    await type(page, model);
  }
  await box.getByRole("button", { name: "Add", exact: true }).click();
  await expect(card(page, text)).toBeVisible();
}

/** Add step > Tool in the last session: the window's first question, its picker open. */
async function openAddTool(page: Page) {
  await page.getByRole("button", { name: "Add step" }).last().click();
  // TR-10: under More types, which stays open once opened.
  if ((await page.getByTestId("add-more-types").getAttribute("aria-expanded")) === "false") await page.getByTestId("add-more-types").click();
  await page.getByRole("menuitem", { name: /^Tool/ }).first().click();
  await expect(page.getByTestId("progression-title")).toHaveText("Which tool?");
  await page.getByRole("button", { name: /(^|, )Tool$/ }).click();
}

async function openStep(page: Page, text: string) {
  await card(page, text).getByRole("button", { name: /options$/ }).first().click();
  await page.getByRole("menuitem", { name: /^Edit/ }).click();
  await expect(page.getByTestId("route-field")).toBeAttached();
}
const closeStep = async (page: Page) => {
  await page.getByRole("button", { name: "Done, close the window" }).click();
  await expect(page.getByTestId("route-field")).toHaveCount(0);
};

/** In the step's window: Route > Add a link > the build's own Tool tile. */
async function throughTool(page: Page, step: string, tool: string) {
  await openStep(page, step);
  const route = page.getByTestId("route-field");
  await route.getByRole("button", { name: "Add a link" }).click();
  await route.getByRole("button", { name: /Select a tool/ }).click();
  await type(page, tool);
  await expect(route.getByTestId("route-link")).toHaveCount(2);
  await closeStep(page);
}

/** A window tall enough for the five sessions, the first near its top. */
async function showSessions(page: Page, first: Locator) {
  await page.setViewportSize({ width: 1440, height: 2000 });
  await first.evaluate((element) => window.scrollBy(0, element.getBoundingClientRect().top - 180));
  await page.mouse.move(5, 5);
  await page.waitForTimeout(1200);
}

const CLIP = "Make a six second clip of the kettle";
const PLAN = "Plan the change, then read the code with two subagents";
const KETTLE = "Model the kettle in Blender";
const STYLE = "Draw the kettle in the workshop style";
const STILL = "A brass kettle on slate, north light";

const ROUTES = [
  "Route: Claude Code › Higgsfield (MCP)",
  "Route: Claude Code › Opus 5.5 + Haiku 5.5 · 2 subagents",
  "Route: Claude Code › Blender MCP (MCP)",
  "Route: ComfyUI › Workshop style",
  "Route: Midjourney › Midjourney V8.2",
];

test("five real cases, built by clicking, posted, and drawn on the build page", async ({ browser }) => {
  test.setTimeout(300_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark", deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
  const db = await installFakeDb(page, emptyDraft());
  await servePictures(page);
  await signIn(page);
  await page.goto(`/compose/${iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("title-add").waitFor({ timeout: 90_000 });

  // 1. Higgsfield over MCP in Claude Code, with Seedance 2.5.
  await addSession(page, "Claude Code");
  await addPrompt(page, CLIP);
  await openAddTool(page);
  await type(page, "Higgsfield");
  await page.getByTestId("progression-next").click();
  await page.getByRole("button", { name: "MCP server" }).click();
  await page.getByRole("radio", { name: "Remote (HTTP)" }).click();
  await page.getByTestId("progression-next").click();
  await expect(page.getByTestId("progression-title")).toHaveText("Which models did it run?");
  await page.getByRole("button", { name: "Seedance 2.5" }).click();
  for (let i = 0; i < 4; i += 1) await page.getByTestId("progression-next").click();
  await page.getByTestId("progression-save").click();
  await expect(page.getByTestId("add-tool-dialog")).toHaveCount(0);
  await throughTool(page, CLIP, "Higgsfield");
  await expect(page.getByLabel(ROUTES[0])).toBeVisible();

  // 2. Opus with two Haiku subagents.
  await addSession(page, "Claude Code");
  await addPrompt(page, PLAN, "Opus 5.5");
  for (const title of ["Read the routes", "Read the tests"]) {
    await card(page, PLAN).getByRole("button", { name: /options$/ }).first().click();
    await page.getByRole("menuitem", { name: "Add a subagent" }).click();
    const dialog = page.getByTestId("add-subagent-dialog");
    await dialog.getByLabel("Title", { exact: true }).fill(title);
    await dialog.getByRole("button", { name: /^model/i }).click();
    await type(page, "Haiku 5.5");
    await dialog.getByRole("button", { name: "Add", exact: true }).click();
    await expect(dialog).toHaveCount(0);
  }
  await expect(page.getByLabel(ROUTES[1])).toBeVisible();

  // 3. Blender MCP, from a pasted config.
  await addSession(page, "Claude Code");
  await addPrompt(page, KETTLE);
  await openAddTool(page);
  await page.getByRole("option", { name: "Paste an MCP config" }).click();
  await page.getByRole("textbox", { name: "MCP config" }).fill(CONFIG);
  await expect(page.getByTestId("found-server")).toHaveCount(1);
  await expect(page.getByTestId("not-saved")).toHaveText("Not saved: the value of BLENDER_TOKEN.");
  await page.getByTestId("progression-primary").click();
  await expect(page.getByTestId("add-tool-dialog")).toHaveCount(0);
  await throughTool(page, KETTLE, "Blender MCP");
  await expect(page.getByLabel(ROUTES[2])).toBeVisible();

  // 4. A LoRA on FLUX.2 [klein] 9B, in ComfyUI.
  await addSession(page, "ComfyUI");
  await addPrompt(page, STYLE);
  await openStep(page, STYLE);
  const window = page.getByRole("dialog");
  await window.getByRole("button", { name: /^Change: / }).first().click();
  await window.getByTestId("session-settings-change").getByRole("button", { name: /^model/ }).click();
  await page.getByRole("option", { name: "Another model" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Workshop style");
  await page.getByRole("radio", { name: "LoRA" }).click();
  await page.getByRole("button", { name: /(^|, )Ran in$/ }).click();
  await type(page, "ComfyUI");
  // ComfyUI runs image models, so "Built on" lists those first.
  await page.getByRole("button", { name: "Built on" }).click();
  await expect(page.getByTestId("model-group").first()).toHaveText("Image models");
  await page.getByRole("option", { name: "FLUX.2 [klein] 9B" }).click();
  await expect(page.getByRole("button", { name: /^Built on/ })).toContainText("FLUX.2 [klein] 9B");
  await page.getByTestId("progression-primary").click();
  await expect(page.getByTestId("another-model-dialog")).toHaveCount(0);
  await expect(window.getByTestId("session-settings-value")).toContainText("Workshop style");
  await closeStep(page);

  // 5. A Midjourney session.
  await addSession(page, "Midjourney");
  await addPrompt(page, STILL, "Midjourney V8.2");

  // What was stored: the custom model whole, and no key anywhere.
  const nodes = db.tables.get("build_nodes") ?? [];
  const style = nodes.find((node) => (node.payload as { text?: string }).text === STYLE)?.payload as { settings: { model: unknown } };
  expect(style.settings.model).toMatchObject({ custom: true, kind: "model", name: "Workshop style", model_kind: "lora", built_on: "FLUX.2 [klein] 9B", ran_in: "comfyui" });
  expect(JSON.stringify([...db.tables.values()])).not.toContain("made-up-value");
  const higgsfield = nodes.find((node) => (node.payload as { service?: unknown }).service === "Higgsfield")?.payload;
  expect(higgsfield).toMatchObject({ connection: "mcp", runs_at: "web", models: ["seedance-2-5"] });
  await showSessions(page, page.getByTestId("session-head").first());
  await page.screenshot({ path: `${OUT}/11-real-cases-composer.png` });

  // Post it.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByText("Posted. It is in the Gallery now.")).toBeVisible();

  // The build page.
  await page.goto(`/b2/${(iht.build as unknown as { slug: string }).slug}`, { waitUntil: "load" });
  await page.waitForSelector('[data-testid="build-title-block"]', { timeout: 90_000 });
  for (let n = 1; n <= 5; n += 1) {
    const expand = page.getByRole("button", { name: `Expand Session ${n}` });
    if (await expand.count()) await expand.click();
  }
  for (const text of [CLIP, PLAN, KETTLE, STYLE, STILL]) await expect(page.getByText(text).first()).toBeVisible();
  for (const route of ROUTES) await expect(page.getByLabel(route)).toBeVisible();
  await expect(page.getByTestId("subagent-eyebrow")).toHaveText(["Subagent · Haiku 5.5", "Subagent · Haiku 5.5"]);
  await showSessions(page, page.getByRole("button", { name: "Session 1 · Claude Code" }));
  await page.screenshot({ path: `${OUT}/11-real-cases-build-page.png` });
  expect(errors).toEqual([]);
  await ctx.close();
});
