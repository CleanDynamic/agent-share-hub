// RT-04: Add a tool names its server and the models it ran. On the inheritance tax build, in the dusk theme, it adds Higgsfield
// over remote MCP with Seedance 2.5 and takes `02-server.png` and `03-models.png`, to read beside the reference pictures of the
// same numbers in design/reference/routes/pictures/. The pictures go to design/audits/rt/pictures/. It needs the dev server.
import { expect, test } from "@playwright/test";
import { join } from "node:path";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

const OUT = join(process.cwd(), "design/audits/rt/pictures");

test("Higgsfield over remote MCP, with Seedance 2.5", async ({ browser }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
  await installFakeDb(page, draftSeed("iht"));
  await servePictures(page);
  await signIn(page);
  await page.goto(`/compose/${MAP_VISUALISER_BUILDS.iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 });

  await page.getByTestId("title-add").click();
  // TR-10: under More types, which stays open once opened.
  if ((await page.getByTestId("add-more-types").getAttribute("aria-expanded")) === "false") await page.getByTestId("add-more-types").click();
  await page.getByRole("menuitem", { name: /^Tool/ }).first().click();
  await page.getByRole("button", { name: /(^|, )Tool$/ }).click();
  await page.keyboard.type("Higgsfield");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("progression-eyebrow")).toHaveText("Add a tool · Question 1 of 6");
  await page.getByTestId("progression-next").click();

  await page.getByRole("button", { name: "MCP server" }).click();
  await page.getByRole("radio", { name: "Remote (HTTP)" }).click();
  await expect(page.getByTestId("own-server")).toHaveText("Higgsfield's own · mcp.higgsfield.ai");
  await page.mouse.move(5, 5);
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(OUT, "02-server.png") });
  await page.getByTestId("progression-next").click();

  await expect(page.getByTestId("progression-title")).toHaveText("Which models did it run?");
  await page.getByRole("button", { name: "Seedance 2.5" }).click();
  await page.mouse.move(5, 5);
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(OUT, "03-models.png") });
  for (let i = 0; i < 4; i += 1) await page.getByTestId("progression-next").click();
  await expect(page.getByTestId("review-row").nth(1)).toContainText("MCP server · Remote (HTTP)");
  await expect(page.getByTestId("review-row").nth(2)).toContainText("Seedance 2.5");
  await page.getByTestId("progression-save").click();
  await expect(page.getByTestId("add-tool-dialog")).toHaveCount(0);
  await expect(page.getByTestId("step-card").filter({ hasText: "Higgsfield" }).first()).toBeVisible();
  await ctx.close();
});
