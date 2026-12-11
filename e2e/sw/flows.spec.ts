// SW-11a Part 3: four flows, end to end, at 1440 and 390, on the in-memory database (e2e/a11y/fakeDb.ts). Nothing reaches a server.
import { expect, test } from "@playwright/test";

import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { BUILD, IMPORT_SESSION, ME, NODE_TYPES, NODES, node, openRouter, proposal, table, VIEWPORTS, type Row } from "./support/router";

/** The words CONNECTIVITY.md section 3 puts out (src/test/wordsOut.test.ts holds the list for copy; the spec checks what a reader copies). */
const OUT_WORDS = ["proof", "evidence", "reproduction", "score", "completeness", "streak", "badge", "bounty", "reward", "anatomy", "maker", "makers", "verified"];
const OUT = new RegExp(`(?<![\\w-])(${OUT_WORDS.join("|")})(?![\\w-])`, "i");

const DRAFT = "20000000-0000-4000-8000-000000000002";

for (const viewport of VIEWPORTS) {
  test.describe(`SW flows at ${viewport.name}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test("1. add a session from an export (a file sent with a prompt) and post it: the rows are written and the build page shows the group", async ({ page }) => {
      const db = await installFakeDb(page, {
        node_types: NODE_TYPES,
        profiles: [{ id: ME, username: "me", display_name: "Me", avatar_url: null }],
        builds: [{ id: DRAFT, creator_id: ME, slug: "draft-one", title: "Ticket router", outcome: "Sends each ticket to a team.", shape: "app", status: "draft", completeness: 0, hero_node_id: null, cover_media_id: null, parent_build_id: null, rebuild_note: null, made_with: [], models_used: [], rebuild_count: 0, created_at: "2026-11-02T00:00:00Z", updated_at: "2026-11-02T00:00:00Z", published_at: null, classification: { version: 1, declared: { field: [], task: [], setting: [], data: [], age: null, stack: ["claude"] }, derived: {}, disputes: {}, questions_dismissed: [] }, making: { sessions: [], session_order: [], sessions_meta: {} } }],
        build_nodes: [],
        // The waiting export: the row the connector wrote, with the proposal the parser read (one file, menu.md, sent with the first prompt).
        import_sessions: [{ id: IMPORT_SESSION, creator_id: ME, status: "parsed", client: "claude", model: "claude-opus-4-5", user_turns: 2, assistant_turns: 2, created_at: "2026-11-03T00:00:00Z", build_id: null, target_build_id: null, proposal }],
      });
      await signIn(page);
      await page.goto(`/compose/${DRAFT}`, { waitUntil: "load" });
      // The waiting export is offered in the Sources column at desktop width, and on a phone from the empty List.
      if (viewport.width < 768) {
        await page.getByRole("button", { name: /Import from connected chats/ }).click();
        await page.getByText("2 prompts").first().click();
      } else {
        await page.getByText("Available to add").waitFor({ timeout: 60_000 });
        await page.getByRole("button", { name: "Add session", exact: true }).first().click();
      }

      // The rows: the first prompt uses the file, the file is attached to it, the second prompt stands alone.
      await expect.poll(() => table(db, "build_nodes").length, { timeout: 30_000 }).toBe(3);
      const nodes = table(db, "build_nodes");
      const first = nodes.find((row) => (row.payload as Row).text === "Draft the routing card from menu.md, one line per team.")!;
      const file = nodes.find((row) => row.type === "document")!;
      expect(file.payload).toMatchObject({ title: "menu.md", attached: true });
      expect((first.payload as { uses: { node_id: string }[] }).uses).toEqual([expect.objectContaining({ node_id: file.id })]);
      expect(nodes.find((row) => (row.payload as Row).text === "Make it shorter.")).toBeTruthy();
      await expect(page.getByText("Added Session 1 with 2 prompts.").first()).toBeVisible();

      // Post it, from the page as the rows now read it.
      await page.reload({ waitUntil: "load" });
      await page.getByTestId("build-list").waitFor({ timeout: 60_000 });
      await page.getByRole("button", { name: "Post", exact: true }).first().click();
      // On a computer the checklist, then the confirmation (e2e/tier2/posting.spec.ts goes the same way). On a phone Post opens the ready
      // sheet first, and the sheet has no "post anyway": the Classification is saved from it (reported as a difference).
      if (viewport.width >= 768) {
        await page.getByTestId("checklist-publish").click();
        await page.getByTestId("confirm-publish").click();
      } else {
        // The sheet lists what is still recommended (the Classification); saving it there lets Post ask.
        await page.getByTestId("ready-row").click();
        await page.getByRole("button", { name: "Save", exact: true }).click();
        await page.getByRole("button", { name: "Post", exact: true }).first().click();
        await page.getByRole("alertdialog").getByRole("button", { name: "Post", exact: true }).click();
      }
      await expect.poll(() => table(db, "builds")[0].status, { timeout: 30_000 }).toBe("published");

      // The build page shows the group: the prompt, with menu.md sent with it.
      await page.goto("/b2/draft-one", { waitUntil: "load" });
      await page.getByTestId("build-list").waitFor({ timeout: 60_000 });
      const step = page.locator('[data-testid="step-card"]').first();
      await expect(step).toContainText("Draft the routing card from menu.md, one line per team.");
      await expect(step).toContainText("menu.md");
      // The count line counts top-level steps: the file came with Step 1, so it is not a step of its own.
      await expect(page.getByText(/^1 session · 2 steps/)).toBeVisible();
    });

    test("2. change a model in the progression: Step 3 carries it, and the Builds model filter finds the build after the save", async ({ page }) => {
      const db = await openRouter(page, `/compose/${BUILD}`, { mine: true });
      await page.getByRole("button", { name: "Session 2 options" }).click();
      await page.getByRole("menuitem", { name: "Edit session…" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("button", { name: "Edit" }).nth(1).click();
      // The model menu is opened from the keyboard: a pointer click on its button left it closed here (reported, not fixed).
      await dialog.getByRole("button", { name: /^model / }).focus();
      await page.keyboard.press("Enter");
      // A menu of radio items at desktop width, a list sheet on a phone.
      await page.getByRole("menuitemradio", { name: "Haiku 5.5" }).or(page.getByRole("option", { name: "Haiku 5.5", exact: true })).first().click();
      await dialog.getByRole("button", { name: "Review" }).click();
      await dialog.getByRole("button", { name: "Save" }).click();

      await expect.poll(() => ((table(db, "builds")[0].making as { sessions_meta: Record<string, { model?: string }> }).sessions_meta.k2.model)).toBe("Haiku 5.5");
      // Step 3 is a prompt of Session 2 and carries the session's model.
      // On a phone Session 2 is folded: open it first.
      if ((await page.locator('[data-testid="step-card"]').count()) < 3) await page.getByRole("button", { name: "Expand Session 2" }).click();
      const step3 = page.locator('[data-testid="step-card"]').nth(2);
      await step3.scrollIntoViewIfNeeded();
      if (viewport.width < 768) {
        // A tap chooses the step and opens its details; Edit there opens its window.
        await step3.click();
        await page.getByRole("button", { name: "Edit", exact: true }).click();
      } else await step3.dblclick();
      await expect(page.getByTestId("full-prompt-window")).toContainText("Claude Code · Haiku 5.5");
      await page.keyboard.press("Escape");

      // The stored models, written with the counts.
      await expect.poll(() => table(db, "builds")[0].models_used, { timeout: 30_000 }).toContain("Haiku 5.5");

      // The Builds page, filtered to Haiku 5.5, lists the build (the filter reads models_used; the fake answers it, see fakeDb.ts `ov`).
      await page.goto("/builds?model=haiku-5-5", { waitUntil: "load" });
      await expect(page.getByRole("link", { name: /Ticket router/ }).first()).toBeVisible({ timeout: 60_000 });
      await page.goto("/builds?model=fable-5-1", { waitUntil: "load" });
      await expect(page.getByRole("link", { name: /Ticket router/ })).toHaveCount(0, { timeout: 60_000 });
    });

    test("3. Copy: the build's own words, step numbers, and none of the field names or the words that are out (BP-02)", async ({ page, context }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await openRouter(page, "/b2/router");
      // The breadcrumb's band sits over the dock at this width; the click is sent to the button itself (reported).
      await page.getByTestId("build-copy-for-ai").dispatchEvent("click");
      const text = await page.evaluate(() => navigator.clipboard.readText());
      expect(text).toContain("Step 1. Plan the ticket router\nPlan a router that sends each support ticket to billing, delivery or product.");
      expect(text).toContain("Step 2. Ticket router\nRead each new ticket and send it to billing, delivery or product.");
      expect(text).toMatch(/Step 2\.\d+\. Route a ticket\nRoute this ticket: my parcel is late\./);
      expect(text).toContain("Step 3. Check the routes");
      // BP-02: Copy is words only. The approvals and every other setting are in the downloaded file, not here.
      expect(text).not.toMatch(/Approvals:|Text:|Model:|Session:|^#/m);
      expect(text).not.toMatch(/Autonomy|Permission mode|approval_mode/i);
      expect(text).not.toMatch(OUT);
    });

    test("4. the quote test: a quote of Step 2 opens Step 2 from its link", async ({ page }) => {
      // Step 2 is a plain prompt here: a quote of an agent step draws no quote card (reported in the PR), so the agent stays out of this one.
      const plain = NODES.filter((row) => row.id !== "n2a").map((row) => (row.id === "n2" ? node("n2", "Build the router", { text: "Build the router from the plan.", session: "k2" }, 1) : row));
      const db = await openRouter(page, "/b2/router", { nodes: plain });
      await page.getByRole("button", { name: "Step 2 options" }).click();
      await page.getByRole("menuitem", { name: "Comment on this step" }).click();
      await page.getByRole("textbox", { name: "Add a comment" }).fill("This is the step to copy.");
      await page.getByRole("button", { name: "Post", exact: true }).click();
      await expect.poll(() => table(db, "build_comments").length).toBe(1);
      expect(table(db, "build_comments")[0]).toMatchObject({ node_id: "n2", work_kind: "quote" });
      const quote = page.getByTestId("comment-quote");
      await expect(quote).toContainText("Build the router");
      await quote.getByRole("link").first().click();
      await expect(page).toHaveURL(/#node-n2$/);
      // The link brings Step 2 into view in the build's own list (the quote's own copy of the card carries the same id: reported).
      await expect(page.getByTestId("build-steps").locator('[data-testid="step-card"][data-node-id="n2"]')).toBeInViewport();
    });
  });
}
