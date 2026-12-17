// CM-05: Answered says what helped. The starter opens Mark answered, chooses a reply and writes a note; the note shows above the replies,
// which stay in time order; Undo answered takes it away. A Discuss post never offers it. At 1440 a window, at 390 a sheet. Pictures go to
// test-results/community/ to read beside design/reference/community/.

import { expect, test } from "@playwright/test";

import { ME } from "../tier2/support/supabaseStub";
import { installWorld } from "../tier3/support/openbuildsWorld";
import { obWorld } from "./support/world";

const SIZES = [
  { name: "1440", width: 1440, height: 1100 },
  { name: "390", width: 390, height: 844 },
];
const me = { id: ME.id, username: ME.username, display_name: ME.display_name, avatar_url: null };

function mine(kind: string) {
  const world = obWorld();
  for (const post of world.posts.filter((entry) => entry.id === "p1")) Object.assign(post, { author_id: ME.id, author: me, kind, answered_at: null });
  return world;
}

for (const size of SIZES) {
  test.describe(`at ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test("the starter marks it answered with a reply and a note, sees the note above the replies, and undoes it", async ({ page }) => {
      const world = mine("ask_for_help");
      await installWorld(page, world, { signedIn: true });
      await page.goto("/openbuilds/topics/p1");
      await expect(page.getByTestId("reply").first()).toBeVisible({ timeout: 30_000 });
      const before = await page.getByTestId("reply").allTextContents();

      await page.getByRole("button", { name: "Mark answered", exact: true }).first().click();
      const window = page.getByRole("dialog", { name: "Mark answered" });
      await expect(window.getByText("What helped?")).toBeVisible();
      await expect(window.getByText("Only you can mark or undo this")).toBeVisible();
      await window.getByRole("checkbox").first().check();
      await window.getByLabel(/Note/).fill("Adding the Vercel address to Redirect URLs fixed it.");
      await expect(window.getByTestId("answer-note")).toContainText("marked this answered");
      if (size.width > 768) {
        const box = await window.boundingBox();
        expect(Math.round(box?.width ?? 0)).toBeGreaterThanOrEqual(440);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: `test-results/community/cm05-mark-answered-window-${size.name}.png` });

      await window.getByRole("button", { name: "Mark answered", exact: true }).click();
      await expect(window).toHaveCount(0);
      const note = page.getByTestId("answer-note");
      await expect(note).toContainText("“Adding the Vercel address to Redirect URLs fixed it.”");
      await expect(note.getByTestId("answer-note-reply")).toHaveCount(1);
      await expect.poll(() => world.created.answered.at(-1)).toMatchObject({ _post_id: "p1", _answered: true, _reply_ids: ["r1"] });
      // Nothing moves and nothing is labelled best.
      // The piece line now says answered; that is all that changes.
      expect((await page.getByTestId("reply").allTextContents()).map((text) => text.replace(/not answered/g, "answered"))).toEqual(before.map((text) => text.replace(/not answered/g, "answered")));
      await expect(page.getByText(/best answer|accepted answer/i)).toHaveCount(0);
      await note.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `test-results/community/cm05-answer-note-${size.name}.png` });

      await note.getByRole("button", { name: "Undo answered" }).click();
      await expect(page.getByTestId("answer-note")).toHaveCount(0);
      await expect.poll(() => world.created.answered.at(-1)).toMatchObject({ _post_id: "p1", _answered: false });
      await expect(page.getByRole("button", { name: "Mark answered", exact: true }).first()).toBeVisible();
    });

    test("a Discuss post never offers Mark answered", async ({ page }) => {
      await installWorld(page, mine("discuss"), { signedIn: true });
      await page.goto("/openbuilds/topics/p1");
      await expect(page.getByTestId("reply").first()).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole("button", { name: /Mark (as )?answered/ })).toHaveCount(0);
    });
  });
}

test("an attached step says Help requested once", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await installWorld(page, mine("ask_for_help"), { signedIn: true });
  await page.goto("/openbuilds/topics/p1");
  const reply = page.getByTestId("reply").filter({ hasText: "I changed your step" });
  await expect(reply).toBeVisible({ timeout: 30_000 });
  await expect(reply.getByTestId("help-requested")).toHaveCount(1);
});
