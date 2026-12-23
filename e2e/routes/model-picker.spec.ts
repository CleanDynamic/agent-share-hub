// RT-07: Step 6 of the inheritance tax build, its window open and its model picker down: the harness's models under "Claude Code
// runs", each with what it did on the step, and Another model last. Picture 07, read beside 07-proposed-model-picker.jpg.
import { expect, test } from "@playwright/test";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";
import { STEP_SIX, showStepSix, withExampleRoute } from "./example";

const OUT = "design/audits/rt/pictures";

test("the model picker follows the step's route", async ({ browser }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
  await installFakeDb(page, withExampleRoute(draftSeed("iht")));
  await servePictures(page);
  await signIn(page);
  await page.goto(`/compose/${MAP_VISUALISER_BUILDS.iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 });

  await showStepSix(page);
  await page.getByRole("button", { name: "Step 6 options" }).click();
  await page.getByRole("menuitem", { name: /^Edit/ }).click();
  const dialog = page.getByRole("dialog").filter({ hasText: STEP_SIX });
  await dialog.getByRole("button", { name: /^Change: / }).click();
  await dialog.getByRole("button", { name: "model Opus 5.5", exact: true }).first().click();

  const list = page.getByTestId("model-list");
  await expect(list.getByRole("combobox", { name: "Search models" })).toBeFocused();
  await expect(list.getByTestId("model-group")).toHaveText(["Claude Code runs"]);
  await expect(list.getByRole("option", { name: "Opus 5.5", exact: true })).toContainText("main");
  await expect(list.getByRole("option", { name: "Haiku 5.5", exact: true })).toContainText("subagents");
  await expect(list.getByRole("option").last()).toHaveText("Another model");
  const inside = await list.evaluate((element) => {
    const box = element.getBoundingClientRect();
    return box.top >= 0 && box.left >= 0 && box.bottom <= window.innerHeight && box.right <= window.innerWidth;
  });
  expect(inside).toBe(true);
  await page.mouse.move(5, 5);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/07-model-picker.png` });

  // The keyboard finds one and picks it.
  await page.keyboard.type("haiku 5");
  await page.keyboard.press("Enter");
  await expect(list).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "model Haiku 5.5", exact: true }).first()).toBeVisible();
  expect(errors).toEqual([]);
});
