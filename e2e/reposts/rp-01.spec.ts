// RP-01: the rows and the icons at four widths in both themes, into design/audits/rp/rp-01/, and that Repost stands where Rebuild did.
import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";

const OUT = "design/audits/rp/rp-01";
const WIDTHS = [1440, 1180, 900, 390] as const;

for (const width of WIDTHS) {
  test(`the rows and the icons at ${width}`, async ({ browser }) => {
    test.setTimeout(180_000);
    mkdirSync(OUT, { recursive: true });
    const phone = width < 768;
    const ctx = await browser.newContext({ viewport: { width, height: phone ? 844 : 900 }, deviceScaleFactor: 2, isMobile: phone, hasTouch: phone, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
    const open = async (query: string, theme: string) => {
      await page.goto(`/dev/kit/pages/reposts?${query}&theme=${theme}`, { waitUntil: "load" });
      await expect(page.locator("[data-reposts-shot]")).toBeVisible({ timeout: 60_000 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    };
    const box = async (name: string) => (await page.getByRole("region", { name: "A build", exact: true }).locator(`[data-engagement-action="${name}"]`).boundingBox())!;

    for (const theme of ["dusk", "noon"]) {
      await open("shot=rows&live=0", theme);
      const before = { rebuild: await box("rebuild"), like: await box("like"), save: await box("save"), comment: await box("comment") };
      if (theme === "dusk") await page.screenshot({ path: `${OUT}/${width}-${theme}-not-live.jpg`, type: "jpeg", quality: 85, fullPage: true });
      await open("shot=rows", theme);
      expect((await box("repost")).x).toBeCloseTo(before.rebuild.x, 0);
      for (const name of ["comment", "like", "save"] as const) expect((await box(name)).x, name).toBeCloseTo(before[name].x, 0);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${OUT}/${width}-${theme}-live.jpg`, type: "jpeg", quality: 85, fullPage: true });
      if (width === 1440 || width === 390) {
        await open("shot=icons", theme);
        await page.locator("[data-reposts-shot]").screenshot({ path: `${OUT}/icons-${width}-${theme}.jpg`, type: "jpeg", quality: 90 });
      }
    }

    // More, with Rebuild first.
    await open("shot=rows", "dusk");
    const build = page.getByRole("region", { name: "A build", exact: true });
    await build.getByTestId("feed-more").click();
    const items = phone ? page.getByTestId("more-sheet").locator("a, button") : page.getByRole("menu").getByRole("menuitem");
    await expect(items.first()).toHaveText("Rebuild");
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/${width}-dusk-more.jpg`, type: "jpeg", quality: 85 });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
