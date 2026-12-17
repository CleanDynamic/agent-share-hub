// CM-08: Compare replaces Line up steps. A reply's suggested edit opens beside the step it came from, matched by its own target, from
// the reply ("Compare with the original") and from Shared work ("Compare"). Pictures go to test-results/community/ to read beside
// design/reference/community/07-proposed-compare.jpg.

import { expect, test } from "@playwright/test";

import { installWorld } from "../tier3/support/openbuildsWorld";
import { obWorld } from "./support/world";

const SIZES = [
  { name: "1440", width: 1440, height: 1000 },
  { name: "390", width: 390, height: 844 },
];

/** r4 suggests an edit to Maya's Step 2 (n2), the step the post is about. */
function withSuggestion() {
  const world = obWorld();
  const r4 = world.posts.find((post) => post.id === "r4");
  if (r4) {
    r4.attachments = [
      {
        position: 0,
        kind: "step",
        build_id: "b1",
        node_id: "n2",
        part_key: null,
        session_key: null,
        media_path: null,
        media_kind: null,
        snapshot: {
          suggestion: true,
          type: "prompt",
          title: "Add the redirect URL",
          payload: { text: "After sign-in, send people back to SITE_URL +\n/bookings, so local, preview and production each\nreturn to their own address." },
          was: { title: "Add the redirect URL", payload: { text: "After sign-in, send people back to /bookings." } },
        },
      },
    ];
  }
  return world;
}

for (const size of SIZES) {
  test.describe(`at ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test("Compare with the original opens the edit beside its own step, and Line up steps is gone", async ({ page }) => {
      await installWorld(page, withSuggestion(), { signedIn: true });
      await page.goto("/openbuilds/topics/p1?lineup=1");
      const open = page.getByRole("button", { name: "Compare with the original" });
      await expect(open).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole("checkbox", { name: "Line up steps" })).toHaveCount(0);
      await open.click();

      await expect(page).toHaveURL(/compare=r4%3A0/);
      const window = page.getByTestId(size.width < 768 ? "modal-sheet" : "compare-window").last();
      const scope = size.width < 768 ? page : window;
      await expect(scope.getByTestId("modal-eyebrow")).toHaveText("Step 2 · Prompt");
      await expect(scope.getByTestId("modal-title")).toHaveText("Add the redirect URL");
      await expect(scope.getByTestId("modal-place")).toHaveText("Suggested edit in reply to Maya Chen");
      await expect(scope.getByRole("radio", { name: "Changes" })).toHaveAttribute("aria-checked", "true");
      await expect(scope.getByTestId("compare-removed")).toHaveText(/send people back to \/bookings\./);
      await expect(scope.getByTestId("compare-added")).toHaveCount(3);
      await expect(scope.getByTestId("compare-against-changed")).toHaveText("The prompt");
      await expect(scope.getByTestId("modal-status")).toHaveText("Original unchanged until Maya uses it");
      // Only Maya, the builder, is offered Use this in a draft.
      await expect(scope.getByRole("button", { name: "Use this in a draft" })).toHaveCount(0);
      await page.screenshot({ path: `test-results/community/cm08-compare-${size.name}.png` });

      await page.keyboard.press("Escape");
      await expect(page).not.toHaveURL(/compare=/);
    });

    test("Shared work's Compare opens the same window", async ({ page }) => {
      await installWorld(page, withSuggestion(), { signedIn: true });
      await page.goto("/openbuilds/topics/p1?view=shared");
      const shared = page.getByRole("region", { name: "Shared work", exact: true });
      await expect(shared.getByTestId("shared-card").first()).toBeVisible({ timeout: 30_000 });
      await shared.getByRole("button", { name: "Compare" }).first().click();
      await expect(page).toHaveURL(/compare=r4%3A0/);
      await expect(page.getByTestId("modal-place")).toHaveText("Suggested edit in reply to Maya Chen");
    });
  });
}
