// RE-15 and RE-16 on the real pages: what they made is asked about before it is a draft, and a suggestion a tool prepared is read and
// sent by its person. With SHOTS=1 each view is kept in test-results/your-ai/.
import { expect, test, type Page } from "@playwright/test";

import { BUILD, VARIABLE, account, open, seed, type Shown } from "./support";

type Row = Record<string, unknown>;
const shot = async (page: Page, name: string) => {
  if (!process.env.SHOTS) return;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/your-ai/${name}.png` });
};
const PROPOSAL = "16000000-0000-4000-8000-0000000000f1";
const COMMENT = "16000000-0000-4000-8000-0000000000c1";

/** A suggestion waiting on the engine's prompt: one line added at its end, over the step as it was before the builder's own later edit. */
function waiting(live: () => Row) {
  const rows = seed() as Record<string, Row[]>;
  const node = rows.build_nodes.find((one) => one.title === "Write the engine from the rules table") as Row;
  const payload = node.payload as Row;
  const was = String(payload.text);
  payload.text = was.replace("five", "ten");
  const text = `${was} Add a check that the taper never takes the residence band below zero.`;
  rows.post_proposals = [{
    id: PROPOSAL, kind: "suggestion", space_id: null, thread_id: null, reply_to_id: null, title: null, body: "Estates just over £2m hit an edge case in our tests. One extra line in the prompt caught it.",
    piece_refs: [], attachment_ids: [], content_origin: "mixed", revision: 1, status: "needs_review", expires_at: "2099-01-01T00:00:00Z", prepared_by: "Claude", posted_post_id: null, created_at: "2026-12-28T10:00:00Z",
    build_id: BUILD.id, node_id: node.id, posted_comment_id: null, snapshot: { role: "instruction", type: node.type, title: node.title, payload: { ...payload, text }, was: { title: node.title, payload: { ...payload, text: was } } },
  }];
  const row = rows.post_proposals[0];
  const already = [{ id: "16000000-0000-4000-8000-0000000000c0", who: "kai", body: "Two estates aren't enough to see the taper.", used_at: null, created_at: "2026-12-20T10:00:00Z", snapshot: { ...(row.snapshot as Row), payload: { ...payload, text: was.replace("five", "twenty") } } }];
  const rpcs = {
    suggestions_on: () => already,
    revise_post_proposal: ({ _body }: Row) => { const now = live(); Object.assign(now, { body: _body, revision: Number(now.revision) + 1 }); return { id: PROPOSAL, revision: now.revision }; },
    send_suggestion: ({ _revision }: Row) => {
      if (_revision !== live().revision) throw Object.assign(new Error("changed"), { code: "BGREV" });
      Object.assign(live(), { status: "posted", posted_comment_id: COMMENT });
      return COMMENT;
    },
  };
  return { rows, rpcs };
}

for (const phone of [false, true]) {
  const at = phone ? "390" : "1440";
  test(`a prepared suggestion at ${at}: both versions, what is there already, the reason changed, sent once`, async ({ browser }) => {
    let shown: Shown | null = null;
    const live = () => shown?.db.tables.get("post_proposals")?.[0] as Row;
    const { rows, rpcs } = waiting(live);
    shown = await open(browser, { rows, rpcs, signedIn: true, phone, scale: process.env.SHOTS ? 2 : 1, path: `/drafts/prepared/${PROPOSAL}`, wait: "prepared-suggestion" });
    const { page, errors, asked, close } = shown;
    const view = page.getByTestId("prepared-suggestion");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Prepared suggestion");
    await expect(view).toContainText("The builder has changed this step since you started from it.");
    const suggested = view.locator('[data-version="suggested"]');
    await expect(suggested.getByTestId("words-added")).toContainText("Add a check that the taper never");
    if (phone) await view.getByRole("tab", { name: "Current" }).click();
    await expect(view.locator('[data-version="current"]').getByTestId("words-added")).toHaveText("ten");
    await expect(view.getByTestId("suggested-already")).toContainText("@kai");
    await shot(page, `${at}-suggestion`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const send = view.getByRole("button", { name: "Send suggestion" });
    await view.getByLabel("Why, for the builder").fill("Three of our estates went below zero.");
    await expect(send).toBeDisabled();
    await view.getByRole("button", { name: "Save changes" }).click();
    await expect(send).toBeEnabled();
    expect(live().status).toBe("needs_review");
    await send.scrollIntoViewIfNeeded();
    if (phone) expect((await send.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await shot(page, `${at}-suggestion-end`);
    await send.click();
    await expect(page).toHaveURL(new RegExp(`/b2/${BUILD.slug}#comment-${COMMENT}`));
    expect(asked.filter((one) => one.name === "send_suggestion").map((one) => one.args)).toEqual([{ _id: PROPOSAL, _revision: 2 }]);
    expect(errors).toEqual([]);
    await close();
  });

  test(`a finished making at ${at}: their values are listed first, and nothing is made until they say`, async ({ browser }) => {
    const rows = seed();
    const { rows: makings, rpcs } = account(rows);
    const { page, asked, errors, close } = await open(browser, { rows, rpcs, signedIn: true, phone, scale: process.env.SHOTS ? 2 : 1 });
    await expect.poll(() => asked.some((one) => one.name === "list_makings")).toBe(true);
    (rpcs.start_making as (args: Row) => unknown)({ _what: "build" });
    const steps = makings[0].steps as Row[];
    steps.forEach((step) => Object.assign(step, { done: true, reached: true }));
    const first = steps.find((step) => step.type === "prompt") as Row;
    first.changes = [{ kind: "changed", what: "Names the firm", text: "Write it for Northgate Legal." }];
    Object.assign(makings[0], { state: "finished", changed: 1, variables: { [VARIABLE]: "Northgate Legal" } });
    await page.goto(`/rebuild/${BUILD.slug}?making=${makings[0].id}`);
    await expect(page.getByTestId("version-value")).toContainText("Northgate Legal", { timeout: 45_000 });
    await expect(page.getByRole("radio", { name: "Make a variable" }).or(page.getByRole("radio", { checked: true })).first()).toBeVisible();
    await shot(page, `${at}-version`);
    expect((rows.builds as Row[]).filter((build) => build.parent_build_id === BUILD.id)).toHaveLength(0);
    expect(errors).toEqual([]);
    await close();
  });
}
