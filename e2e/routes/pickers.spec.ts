// RT-02: Add a tool takes Higgsfield. Types it in the picker on the inheritance tax build, in the dusk theme, and takes
// `01-picker.png` to read beside `design/reference/routes/pictures/01-proposed-picker.jpg`. The picture goes to
// design/audits/rt/pictures/. It needs the dev server.
import { expect, test } from "@playwright/test";
import { join } from "node:path";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

const OUT = join(process.cwd(), "design/audits/rt/pictures");

test("Add a tool offers Higgsfield, with its jobs and no refusal", async ({ browser }) => {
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
  await expect(page.getByTestId("progression-title")).toHaveText("Which tool?");
  await page.getByRole("button", { name: /(^|, )Tool$/ }).click();
  await page.keyboard.type("Higgsfield");
  const row = page.getByRole("option", { name: /Higgsfield/ });
  await expect(row).toBeVisible();
  await expect(row.getByTestId("picker-row-jobs")).toHaveText("Video and image · MCP, API, CLI");
  await expect(row).not.toHaveAttribute("aria-disabled", "true");
  await expect(page.getByText(/is an AI tool/)).toHaveCount(0);
  await page.mouse.move(5, 5);
  await page.screenshot({ path: join(OUT, "01-picker.png") });
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: /(^|, )Tool$/ })).toContainText("Higgsfield");
  await ctx.close();
});
