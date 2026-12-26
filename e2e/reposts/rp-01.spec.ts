// RP-01: that Repost stands where Rebuild did, on Home itself: the sample community (shared.ts) with RP-02's tables, and as a database
// without them answers. RP-10 moved this here from a dev page of its own. Its pictures are in design/audits/rp/rp-01/.
import { expect, test, type Page } from "@playwright/test";

import { noSideways, openCommunity, sizeOf, type Community } from "./shared";

/** A database without RP-02: no function that says who reposted what, and a feed whose rows know nothing of it. */
async function withoutReposts({ page, sample }: Community): Promise<void> {
  await page.route("**/rest/v1/rpc/get_repost_state*", (route) => route.fulfill({ status: 404, json: { code: "PGRST202", message: "Could not find the function", details: null, hint: null } }));
  await page.route("**/rest/v1/rpc/get_build_feed*", (route) => {
    const rows = sample.rpcs.get_build_feed((route.request().postDataJSON() ?? {}) as Record<string, unknown>) as unknown as Record<string, unknown>[];
    return route.fulfill({ json: rows.map((row) => Object.fromEntries(Object.entries(row).filter(([column]) => !column.startsWith("repost")))) });
  });
}
/** The calculator's own card. */
const item = (page: Page) => page.locator('[data-testid="home-feed-item"][data-kind="build"]').filter({ has: page.getByTestId("feed-build-title").filter({ hasText: "Inheritance tax desk calculator" }) }).first();
const row = (page: Page) => item(page).getByTestId("engagement-row");
const places = async (page: Page) => {
  await page.goto("/", { waitUntil: "load" });
  await expect(row(page)).toBeVisible({ timeout: 60_000 });
  return row(page).locator("[data-engagement-action]").evaluateAll((all) => all.map((one) => ({ name: one.getAttribute("data-engagement-action"), x: Math.round(one.getBoundingClientRect().x) })));
};

for (const width of [1440, 1180, 900, 390]) {
  test(`Repost stands where Rebuild did, which is first in More, at ${width}`, async ({ browser }) => {
    test.setTimeout(150_000);
    const size = sizeOf(width);
    const today = await openCommunity(browser, size);
    await withoutReposts(today);
    const before = await places(today.page);
    expect(before.map((one) => one.name)).toEqual(["comment", "rebuild", "like", "save"]);
    await expect(today.page.locator('[data-engagement-action="repost"]')).toHaveCount(0);
    await expect(today.page.getByTestId("feed-rebuild-count")).toHaveCount(0);
    expect(today.errors).toEqual([]);
    await today.ctx.close();

    const { ctx, page, errors } = await openCommunity(browser, size);
    const after = await places(page);
    expect(after).toEqual(before.map((one) => (one.name === "rebuild" ? { ...one, name: "repost" } : one)));
    await noSideways(page);
    await expect(item(page).getByTestId("feed-rebuild-count")).toHaveText("3 rebuilds");
    await item(page).getByTestId("feed-more").click();
    const items = size.phone ? page.getByTestId("more-sheet").locator("a, button") : page.getByRole("menu").getByRole("menuitem");
    await expect(items.first()).toHaveText("Rebuild");
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
