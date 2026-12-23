// RT-03: servers, tools and models that aren't listed. On the inheritance tax build, in the dusk theme, it takes
// `04-server-by-hand.png`, `05-pasted-config.png` and `08-another-model.png`, to read beside the reference pictures of the same
// numbers in design/reference/routes/pictures/. The pictures go to design/audits/rt/pictures/. It needs the dev server.
import { expect, test, type Page } from "@playwright/test";
import { join } from "node:path";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

const OUT = join(process.cwd(), "design/audits/rt/pictures");

/** The config in `05-proposed-pasted-config.jpg`, its token made up. */
const CONFIG = `{ "mcpServers": {
  "higgsfield": {
    "url": "https://mcp.higgsfield.ai" },
  "blender": {
    "command": "uvx", "args": ["blender-mcp"] },
  "replicate": {
    "command": "npx", "args": ["-y", "replicate-mcp"],
    "env": { "REPLICATE_API_TOKEN": "r8_9fKqXv2LmN0pQrStUvWxYz1234567890abcd" } }
} }`;

async function composer(page: Page) {
  await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
  await installFakeDb(page, draftSeed("iht"));
  await servePictures(page);
  await signIn(page);
  await page.goto(`/compose/${MAP_VISUALISER_BUILDS.iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 });
}

async function addTool(page: Page) {
  await page.getByTestId("title-add").click();
  // TR-10: under More types, which stays open once opened.
  if ((await page.getByTestId("add-more-types").getAttribute("aria-expanded")) === "false") await page.getByTestId("add-more-types").click();
  await page.getByRole("menuitem", { name: /^Tool/ }).first().click();
  await expect(page.getByTestId("progression-title")).toHaveText("Which tool?");
  await page.getByRole("button", { name: /(^|, )Tool$/ }).click();
}

test("a server by hand, and a pasted config", async ({ browser }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  await composer(page);

  await addTool(page);
  await expect(page.getByRole("option", { name: "Add another MCP server" })).toBeVisible();
  await page.getByRole("option", { name: "Add another MCP server" }).click();
  await expect(page.getByTestId("progression-title")).toHaveText("Which MCP server?");
  await page.getByLabel("Name", { exact: true }).fill("Blender MCP");
  await page.getByLabel("Link", { exact: true }).fill("github.com/ahujasid/blender-mcp");
  await page.getByRole("radio", { name: "Local (stdio)" }).click();
  await page.getByRole("radio", { name: "Someone else" }).click();
  await page.mouse.move(5, 5);
  await page.screenshot({ path: join(OUT, "04-server-by-hand.png") });
  await page.getByTestId("progression-next").click();
  await expect(page.getByTestId("progression-title")).toHaveText("How was it connected?");
  await expect(page.getByRole("button", { name: "MCP server" })).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("progression-back").click();
  await page.getByTestId("progression-back").click();
  await expect(page.getByTestId("progression-title")).toHaveText("Which tool?");

  await page.getByRole("button", { name: /(^|, )Tool$/ }).click();
  await page.getByRole("option", { name: "Paste an MCP config" }).click();
  await expect(page.getByTestId("progression-title")).toHaveText("Paste an MCP config");
  await page.getByRole("textbox", { name: "MCP config" }).fill(CONFIG);
  await expect(page.getByTestId("found-server")).toHaveCount(3);
  await expect(page.getByTestId("not-saved")).toHaveText("Not saved: the value of REPLICATE_API_TOKEN.");
  // Replicate is in the registry from RT-03 on, so its row has its logo and "listed", as the picture shows.
  await expect(page.getByTestId("found-server").nth(2)).toContainText("Replicate");
  await expect(page.getByTestId("found-server").nth(2)).toContainText("listed");
  await expect(page.getByText("9fKqXv2", { exact: false })).toHaveCount(0);
  await expect(page.getByTestId("progression-primary")).toHaveText("Add 3");
  await page.mouse.move(5, 5);
  await page.screenshot({ path: join(OUT, "05-pasted-config.png") });
  await ctx.close();
});

test("another model", async ({ browser }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  await composer(page);

  // The prompt window keeps a custom model whole: open Step 6, in the Claude Code session, then Change on its model line.
  const head = page.getByTestId("session-head").nth(2);
  await head.scrollIntoViewIfNeeded();
  const prompt = page.getByTestId("step-card").filter({ hasText: /write src\/engine\/iht\.ts/ }).first();
  for (let i = 0; i < 3 && !(await prompt.count()); i++) {
    await head.locator("button").first().click();
    await page.waitForTimeout(1500);
  }
  await prompt.scrollIntoViewIfNeeded();
  await prompt.click({ position: { x: 300, y: 12 } });
  await page.getByTestId("sandbox-details-slot").getByRole("button", { name: "Edit", exact: true }).click();
  const window = page.getByRole("dialog");
  await window.getByRole("button", { name: /^Change: / }).first().click();
  await window.getByTestId("session-settings-change").getByRole("button", { name: /^model/ }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("option", { name: "Another model" }).click();
  await expect(page.getByTestId("progression-title")).toHaveText("Which model?");
  await page.getByLabel("Name", { exact: true }).fill("Desk chart style");
  await page.getByRole("radio", { name: "LoRA" }).click();
  await page.getByRole("button", { name: /(^|, )Ran in$/ }).click();
  await page.keyboard.type("ComfyUI");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await page.getByRole("button", { name: "Built on" }).click();
  await expect(page.getByTestId("model-group").first()).toHaveText("Image models");
  await page.getByRole("combobox", { name: "Search models" }).fill("klein");
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(OUT, "08-built-on.png") });
  await page.getByRole("option", { name: "FLUX.2 [klein] 9B" }).click();
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await page.waitForTimeout(400);
  await page.mouse.move(5, 5);
  await page.screenshot({ path: join(OUT, "08-another-model.png") });
  await page.getByTestId("progression-primary").click();
  await expect(page.getByTestId("another-model-dialog")).toHaveCount(0);
  await expect(window.getByTestId("session-settings-value")).toContainText("Desk chart style");
  await ctx.close();
});
