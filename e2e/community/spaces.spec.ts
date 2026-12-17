// CM-10: a space and Find spaces. The head says who runs the space, the tabs are Posts, Shared work and About, Start a post leads,
// and Space information sits in the control fill. Find spaces searches by name and purpose, sorts A to Z or Newest, and counts nothing.
// Both before the migration (the columns and tables missing, said nowhere) and after. Pictures go to test-results/community/ to
// read beside design/reference/community/09-proposed-space.jpg and 10-proposed-find-spaces.jpg.

import { expect, test } from "@playwright/test";

import { installWorld, type World } from "../tier3/support/openbuildsWorld";
import { ME } from "../tier2/support/supabaseStub";
import { ANA, KIT, LEE, MAYA, SAM, obWorld } from "./support/world";

const SIZES = [
  { name: "1440", width: 1440, height: 1100 },
  { name: "390", width: 390, height: 844 },
];

/** The community with CM-10 applied: Kit runs Apps and coding, Ana moderates it, and it has information and examples. */
function applied(): World {
  const world = obWorld();
  world.cm10 = true;
  world.people = [MAYA, SAM, ANA, LEE];
  world.members = [
    ...world.members.map((member) => (member.space_id === "s-apps" && member.user_id === KIT.id ? { ...member, role: "runner" } : member)),
    { space_id: "s-apps", user_id: ANA.id, role: "moderator" },
    ...["s-claude", "s-design", "s-evals"].map((space_id) => ({ space_id, user_id: KIT.id, role: "runner" })),
  ];
  const apps = world.spaces.find((space) => space.id === "s-apps");
  if (apps) {
    apps.purpose_examples = ["Deploys", "sign-in", "databases", "UI prompts", "coding agents"];
    apps.not_for = "Selling services or hiring.";
    apps.space_info = [{ text: "Remove keys before you attach a step.", href: null }, { text: "How to share a session", href: "/help/sessions" }];
  }
  return world;
}

const noCounts = async (text: string) => expect(text).not.toMatch(/\b\d+\s+(members?|posts?|spaces?|people)\b/i);

for (const size of SIZES) {
  test.describe(`at ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test("a space: Run by, Start a post, the three tabs and Space information", async ({ page }) => {
      await installWorld(page, applied(), { signedIn: true });
      await page.goto("/openbuilds/spaces/apps-and-coding");
      await expect(page.getByRole("heading", { level: 1, name: "Apps and coding" })).toBeVisible({ timeout: 30_000 });
      await expect(page.getByText("Run by @kit").first()).toBeVisible();
      await expect(page.getByRole("button", { name: "Start a post" }).first()).toBeVisible();
      for (const tab of ["Posts", "Shared work", "About"]) await expect(page.getByRole("tab", { name: tab })).toBeVisible();
      const info = page.getByRole("region", { name: "Space information" });
      if (size.width >= 1024) {
        await expect(info.getByText("Remove keys before you attach a step.")).toBeVisible();
        await expect(info.getByRole("link", { name: "Notifications: off" })).toHaveAttribute("href", "/settings/notifications");
      }
      await noCounts((await page.locator("main").textContent()) ?? "");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: `test-results/community/cm10-space-${size.name}.png`, fullPage: true });

      await page.getByRole("tab", { name: "About" }).click();
      await expect(page.getByText("Selling services or hiring.")).toBeVisible();
      await expect(page.getByText(/Created by @kit/).first()).toBeVisible();
      await page.screenshot({ path: `test-results/community/cm10-space-about-${size.name}.png`, fullPage: true });
    });

    test("before the migration, the space works and says nothing of it", async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await installWorld(page, obWorld(), { signedIn: true });
      await page.goto("/openbuilds/spaces/apps-and-coding");
      await expect(page.getByRole("heading", { level: 1, name: "Apps and coding" })).toBeVisible({ timeout: 30_000 });
      await expect(page.getByText("Run by @kit").first()).toBeVisible();
      await expect(page.getByText(/migration|isn't open yet/i)).toHaveCount(0);
      expect(errors).toEqual([]);
    });

    test("Find spaces: search, A to Z or Newest, Run by, Propose a space, and no counts", async ({ page }) => {
      await installWorld(page, applied(), { signedIn: true });
      await page.goto("/openbuilds");
      const open = size.width >= 761 ? page.getByRole("button", { name: "Find spaces" }).first() : page.getByRole("button", { name: "Find spaces" }).last();
      await expect(open).toBeVisible({ timeout: 30_000 });
      await open.click();
      // The phone draws the window as a bottom sheet, which carries no test id: find it by its name.
      const win = page.getByRole("dialog", { name: "Find spaces" });
      await expect(win.getByTestId("found-space")).toHaveCount(4, { timeout: 15_000 });
      expect(await win.getByTestId("found-space").locator("a").allTextContents()).toEqual(["Apps and coding", "Claude Code", "Design systems", "Prompt evals"]);
      await expect(win.getByText("Run by @kit").first()).toBeVisible();
      await expect(win.getByRole("button", { name: "Propose a space" })).toBeEnabled();
      await noCounts((await win.textContent()) ?? "");
      await page.screenshot({ path: `test-results/community/cm10-find-spaces-${size.name}.png`, fullPage: false });

      // Search reads the name, the purpose and the examples ("UI prompts" is one of Apps and coding's), so search a word only one has.
      await win.getByRole("searchbox", { name: "Search by name or purpose" }).fill("testing");
      await expect(win.getByTestId("found-space")).toHaveCount(1);
      await expect(win.getByTestId("found-space").locator("a")).toHaveText("Prompt evals");
    });
  });
}

test("ME is a member of Apps and coding in the sample", () => {
  expect(obWorld().members.some((member) => member.space_id === "s-apps" && member.user_id === ME.id)).toBe(true);
});
