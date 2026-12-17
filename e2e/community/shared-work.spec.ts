// CM-07: Shared work replaces the Wall. Every piece shared in the post and its replies, once each, by when it was first shared, of
// every size; an old ?view=wall link opens it. The side panel lists the same pieces. Pictures go to test-results/community/ to read
// beside design/reference/community/04-proposed-shared-work.jpg.

import { expect, test } from "@playwright/test";

import { installWorld } from "../tier3/support/openbuildsWorld";
import { ANA, obWorld } from "./support/world";

const SIZES = [
  { name: "1440", width: 1440, height: 1100 },
  { name: "390", width: 390, height: 844 },
];

function withSession() {
  const world = obWorld();
  const r5 = world.posts.find((post) => post.id === "r5");
  if (r5) {
    r5.author = ANA;
    r5.attachments = [{ position: 0, kind: "session", build_id: "b1", node_id: null, part_key: null, session_key: "s1", media_path: null, media_kind: null, snapshot: { type: "session", title: "First deploy checklist", children: [] } }];
  }
  return world;
}

for (const size of SIZES) {
  test.describe(`at ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test("an old Wall link opens Shared work: a step, a build and a session, the repeated step once", async ({ page }) => {
      await installWorld(page, withSession(), { signedIn: true });
      await page.goto("/openbuilds/topics/p1?view=wall");
      const shared = page.getByRole("region", { name: "Shared work", exact: true });
      await expect(shared.getByTestId("shared-card").first()).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole("button", { name: /^Shared work \d+$/ })).toHaveAttribute("aria-pressed", "true");

      const sizes = await shared.getByTestId("shared-card").evaluateAll((cards) => cards.map((card) => card.getAttribute("data-size")));
      expect(sizes).toEqual(["step", "build", "session"]);
      // p1 and r4 share the same step: one card, with View reply for r4.
      await expect(shared.getByText("Add the redirect URL")).toHaveCount(1);
      await expect(shared.getByText(/Shared from a draft on/)).toHaveCount(1);
      await expect(shared.getByText(/updated .* ago|new build/i)).toHaveCount(0);
      await expect(shared.getByText("Have a step, session or build to share?")).toBeVisible();
      if (size.width >= 1024) {
        const side = page.getByRole("region", { name: "Shared work in this post" });
        await expect(side.getByRole("heading", { name: "Shared work · 3" })).toBeVisible();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: `test-results/community/cm07-shared-work-${size.name}.png`, fullPage: true });

      await shared.getByRole("button", { name: "Attach work" }).click();
      await expect(page).toHaveURL(/\/openbuilds\/topics\/p1(\?|$)(?!.*view=shared)/);
    });
  });
}
