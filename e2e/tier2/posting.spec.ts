// CS-12: posting, end to end, on the in-memory database (e2e/a11y/fakeDb.ts). Nothing reaches the live project.
//
// A draft with a key in a step can't be posted until the key is removed: the Post step names the step with a masked value, holds the
// button, and frees it once the step no longer holds the key.

import { expect, test, type Page } from "@playwright/test";

import { installFakeDb, type FakeDb } from "../a11y/fakeDb";
import { MEMBER, signIn } from "../pagestate/network";

const NODE_TYPES = [
  { key: "prompt", label: "Prompt", category: "instruction", colour: "#E8571A", icon: "MessageSquare", renderer: "prompt", copyable: true, is_active: true, sort: 1, schema: { fields: [{ key: "text", label: "Text", type: "text" }] } },
  { key: "result", label: "Result", category: "evidence", colour: "#2EC4B6", icon: "CircleCheck", renderer: "evidence", copyable: false, is_active: true, sort: 2, schema: { fields: [] } },
];

const ME = MEMBER.id;
const DRAFT = "10000000-0000-4000-8000-000000000002";
const TOKEN = ["NETLIFY_AUTH_TOKEN=", "nfp_", "1234567890abcdefghijAB4f2a"].join("");

const node = (id: string, title: string, payload: Record<string, unknown>, position: number, type = "prompt") => ({
  id, build_id: DRAFT, parent_id: null, position, type, title, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "2026-01-01T00:00:00Z",
});

async function open(page: Page): Promise<FakeDb> {
  const db = await installFakeDb(page, {
    node_types: NODE_TYPES,
    profiles: [{ id: ME, username: "me", display_name: "Me", avatar_url: null }],
    builds: [
      {
        id: DRAFT, creator_id: ME, slug: "inbox-triage", title: "Inbox triage agent", outcome: "Sorts a full inbox.", shape: "agent", status: "draft", completeness: 60,
        hero_node_id: null, cover_media_id: null, parent_build_id: null, rebuild_note: null, made_with: [], created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z", published_at: null,
      },
    ],
    build_nodes: [
      node("n1", "Classify", { text: "Classify the email." }, 0),
      node("n2", "Deploy", { text: "Deploy it.", reply: `Done. I set ${TOKEN} first.` }, 1),
      node("n3", "What it did", { summary: "Cleared 200 emails." }, 2, "result"),
    ],
  });
  await signIn(page);
  await page.goto(`/compose/${DRAFT}`, { waitUntil: "load" });
  return db;
}

const status = (db: FakeDb) => (db.tables.get("builds")?.find((row) => row.id === DRAFT) as Record<string, unknown>).status;

test.describe("posting (CS-12)", () => {
  test("a draft with a token can't be posted until it is removed", async ({ page }) => {
    const db = await open(page);
    await page.getByRole("button", { name: "Post", exact: true }).click();

    // Held: the Post checklist names the step, shows the value masked, and Publish waits.
    const row = page.getByTestId("checklist-blocker-0");
    await expect(row).toContainText("Step 2 contains something that looks like a key: NETLIFY_AUTH_TOKEN=nfp_…4f2a. Remove it before posting.");
    await expect(row).not.toContainText("1234567890abcdefghij");
    await expect(page.getByTestId("checklist-publish")).toBeDisabled();
    await expect(page.getByTestId("checklist-note")).toContainText("Complete 1 required item to post");
    expect(status(db)).toBe("draft");

    // The row's link goes to the step; take the key out.
    await row.getByRole("button", { name: "Go to it" }).click();
    await page.getByText("Deploy", { exact: true }).first().click();
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("textbox", { name: "Response", exact: true }).fill("Done. The token is set in Netlify.");
    await page.keyboard.press("Tab");
    await page.waitForTimeout(600);
    await page.getByRole("button", { name: "Close", exact: true }).click();

    // Free: nothing is held (no checklist stands in the way), and it posts, with what posting allows said under the buttons.
    await page.getByRole("button", { name: "Post", exact: true }).click();
    await expect(page.getByTestId("checklist-blocker-0")).toHaveCount(0);
    if (await page.getByTestId("checklist-publish").isVisible()) await page.getByTestId("checklist-publish").click();
    await expect(page.getByTestId("confirm-reuse")).toHaveText("Anyone can copy, quote, suggest edits to and rebuild this, with credit.");
    await page.getByTestId("confirm-publish").click();
    await page.getByRole("button", { name: "Post without these" }).click().catch(() => undefined);
    await expect.poll(() => status(db)).toBe("published");
  });
});
