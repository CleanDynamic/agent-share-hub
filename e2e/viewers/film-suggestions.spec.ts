// VW-00 Part 2: the suggestion films' walk (design/reference/viewers/openbuilds-suggestion-viewer-phone.mp4 and -desktop.mp4), on
// the real viewer. Tom's suggestion on Step 6 is pressed on the build page; Suggested and Current; Keep my later edit off and on;
// Use this and Keep mine; the replies; on to Priya's suggestion, two versions; past the end; closed.
//
// Frames go to design/audits/vw/films/suggestions/<size>/. The page numbers its steps another way than the films do
// (design/audits/vw/vw-00-before.md, section 10), so nothing here writes a step's number.
import { expect, test } from "@playwright/test";

import { finishFilm } from "../picture-viewer/shared";
import { PRIYAS, TOMS, sgComments, sgNodes } from "./fixture-suggestions";
import { FILMS, READY, SIZES, VIEWER, WAITS, close, frames, itemOf, next, loadOf, openPage, pressSuggestion, swipe } from "./shared";

const THEIRS = "Add a check that the taper never takes the residence band below zero.";

for (const size of SIZES) {
  test(`suggestion viewer, ${size.name} walk`, async ({ browser }) => {
    test.skip(!READY.suggestion, WAITS.suggestion);
    test.setTimeout(240_000);
    const page = await openPage(browser, size, { build_nodes: sgNodes, build_comments: sgComments });
    const frame = frames(page, `suggestions/${size.name}`);

    await pressSuggestion(page, TOMS, () => frame("page"));
    const viewer = page.locator(VIEWER.root("suggestion"));
    await expect(viewer).toBeVisible();
    await expect(viewer.locator(VIEWER.current)).toHaveAttribute(VIEWER.itemId, TOMS);
    const item = itemOf(viewer, size);
    const suggested = item.locator(VIEWER.version("suggested"));
    const current = item.locator(VIEWER.version("current"));

    // Tom's words on one side, Amara's later edit on the other: side by side, or tabs that open on Suggested.
    await expect(suggested).toContainText(THEIRS);
    await frame("open");
    if (size.phone) {
      await expect(item.getByRole("tab", { name: "Suggested" })).toHaveAttribute("aria-selected", "true");
      await swipe(page, { dx: 220 });
      await expect(item.getByRole("tab", { name: "Current" })).toHaveAttribute("aria-selected", "true");
    }
    await expect(current).toContainText("ten estates");
    await frame("current");
    if (size.phone) await swipe(page, { dx: -220 });

    // The bar: the two edits merge, so keeping the later one is offered, and on.
    const keep = item.getByRole("checkbox", { name: "Keep my later edit" });
    await expect(keep).toBeChecked();
    await keep.click();
    await expect(keep).not.toBeChecked();
    await frame("keep-off");
    await keep.click();
    await expect(keep).toBeChecked();
    await expect(item.getByRole("button", { name: "Use this" })).toBeEnabled();
    await expect(item.getByRole("button", { name: "Keep mine" })).toBeEnabled();

    // The two replies: in the panel, or in the sheet from the replies pill.
    if (size.phone) {
      await item.getByRole("button", { name: /repl(y|ies)/i }).click();
      const sheet = page.locator(VIEWER.conversation);
      await expect(sheet).toContainText("That works.");
      await frame("replies");
      // From the heading (y 270): the box under it keeps its own presses.
      await swipe(page, { dy: 340 });
      await expect(sheet).toHaveCount(0);
    } else {
      const reply = viewer.locator(VIEWER.panel).getByText("That works.", { exact: false });
      await reply.scrollIntoViewIfNeeded();
      await expect(reply).toBeVisible();
      await frame("replies");
    }

    // Priya's: the step has not changed since, so there is nothing of Amara's to keep.
    await next(page, viewer, size);
    await expect(viewer.locator(VIEWER.current)).toHaveAttribute(VIEWER.itemId, PRIYAS);
    await expect(itemOf(viewer, size).locator(VIEWER.version("suggested"))).toContainText("£2.35m marked");
    await expect(itemOf(viewer, size).getByRole("checkbox", { name: "Keep my later edit" })).toHaveCount(0);
    await expect(itemOf(viewer, size).getByRole("button", { name: "Keep mine" })).toHaveCount(0);
    await frame("two-versions");

    // It is the last: the desktop has no next, and the phone gives a little and settles.
    if (size.phone) {
      await swipe(page, { dy: -300 });
      await expect(viewer.locator(VIEWER.current)).toHaveAttribute(VIEWER.itemId, PRIYAS);
    } else await expect(viewer.locator(VIEWER.next)).toHaveCount(0);

    await close(page, viewer, size);
    await frame("closed");
    await finishFilm(page, size.name, `${FILMS}/suggestions`, loadOf(page));
  });
}
