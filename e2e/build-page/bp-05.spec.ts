// BP-05: What you need grouped by kind, each row with its logo. Films What you need at four widths in both themes into
// design/audits/bp/bp-05/, beside design/reference/build-page/{desktop,phone}/what-you-need.jpg.
import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { servePictures } from "./storage";
import { AMARA, COMMENTS, PRIYA, TOM, buildSessions, media, nodeTypes, nodes, posted } from "./build";

const OUT = "design/audits/bp/bp-05";
const WIDTHS = [
  { name: "1440", width: 1440, height: 900, phone: false },
  { name: "1180", width: 1180, height: 900, phone: false },
  { name: "900", width: 900, height: 900, phone: false },
  { name: "390", width: 390, height: 844, phone: true },
] as const;
const THEMES = ["light", "dark"] as const;

for (const size of WIDTHS) {
  for (const theme of THEMES) {
    test(`what you need ${size.name} ${theme}`, async ({ browser }) => {
      test.setTimeout(180_000);
      mkdirSync(OUT, { recursive: true });
      const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, colorScheme: theme, isMobile: size.phone, hasTouch: size.phone, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      await page.addInitScript((choice) => window.localStorage.setItem("bg-theme", choice), theme === "dark" ? "dusk" : "noon");
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
      await installFakeDb(page, { node_types: nodeTypes, profiles: [AMARA, PRIYA, TOM], builds: [posted], build_nodes: nodes, build_sessions: buildSessions, build_media: media, build_comments: COMMENTS });
      await servePictures(page);
      await signIn(page);
      await page.goto(`/b2/${posted.slug}`, { waitUntil: "load" });
      await page.waitForSelector('[data-testid="build-title-block"], [data-testid="build-phone-head"]', { timeout: 60_000 });

      const need = page.getByTestId("build-need");
      await expect(need).toBeVisible();
      await need.scrollIntoViewIfNeeded();
      const kinds = need.getByTestId("need-kind");
      await expect(kinds).toHaveCount(4);
      expect(await kinds.evaluateAll((all) => all.map((one) => one.getAttribute("aria-label")))).toEqual(["6 harnesses", "1 model", "1 tool", "4 files"]);
      // Before you connect sits under the tool group; every listed row leads with its tile; the logos have loaded.
      await expect(kinds.nth(2).getByTestId("need-note")).toHaveCount(1);
      await expect(kinds.getByTestId("need-icon")).toHaveCount(12);
      await expect(kinds.nth(2).locator('[data-mark="microsoft-color"]')).toHaveCount(1);
      await expect(need.getByText("Made with")).toHaveCount(0);
      await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="build-need"] img')].every((img) => (img as HTMLImageElement).complete));
      await page.waitForTimeout(400);
      await need.screenshot({ path: `${OUT}/${size.name}-${theme}-what-you-need.png` });

      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
