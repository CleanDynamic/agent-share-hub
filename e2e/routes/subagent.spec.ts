// RT-05 and RT-06: on the inheritance tax build, a step's window shows its route and its models, "Add a subagent" opens from it and
// from the step's menu, and the subagent is numbered inside the step. It needs the dev server. No pictures until RT-08.
import { expect, test } from "@playwright/test";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

test("a subagent from the step's menu, then one from its window", async ({ browser }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await installFakeDb(page, draftSeed("iht"));
  await servePictures(page);
  await signIn(page);
  await page.goto(`/compose/${MAP_VISUALISER_BUILDS.iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 });

  // Step 2 is the first prompt of the build.
  const options = page.getByRole("button", { name: "Step 2 options" });
  await options.click();
  await page.getByRole("menuitem", { name: "Add a subagent" }).click();
  const dialog = page.getByTestId("add-subagent-dialog");
  await dialog.getByLabel("Title", { exact: true }).fill("Read the constants");
  await dialog.getByLabel("What it returned").fill("Five constants");
  await dialog.getByLabel("Messages in its conversation").fill("9");
  await page.screenshot({ path: test.info().outputPath("dialog.png") });
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Read the constants").first()).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("list.png") });

  await options.click();
  await page.getByRole("menuitem", { name: /^Edit/ }).click();
  const route = page.getByTestId("route-field");
  await route.scrollIntoViewIfNeeded();
  await expect(route).toBeVisible();
  await expect(page.getByTestId("prompt-models")).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("window.png") });
  await page.getByRole("button", { name: "Add a subagent" }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Close Add a subagent" }).click();
  await expect(route).toBeAttached();
  expect(errors).toEqual([]);
});
