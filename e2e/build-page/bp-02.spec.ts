// BP-02: Copy and Download. Films the Download menu (the sheet on a phone) at four widths in both themes into
// design/audits/bp/bp-02/, and at 1440 checks what Copy puts on the clipboard and what Download writes for the example build.
import { expect, test } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { servePictures } from "./storage";
import { AMARA, COMMENTS, PRIYA, TOM, buildSessions, media, nodeTypes, nodes, posted } from "./build";

const OUT = "design/audits/bp/bp-02";
const WIDTHS = [
  { name: "1440", width: 1440, height: 900, phone: false },
  { name: "1180", width: 1180, height: 900, phone: false },
  { name: "900", width: 900, height: 900, phone: false },
  { name: "390", width: 390, height: 844, phone: true },
] as const;
const THEMES = ["light", "dark"] as const;
const ROWS = ["The build, for an AI (.md)", "The build file, to import"];

for (const size of WIDTHS) {
  for (const theme of THEMES) {
    test(`copy and download ${size.name} ${theme}`, async ({ browser }) => {
      test.setTimeout(180_000);
      mkdirSync(OUT, { recursive: true });
      const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, colorScheme: theme, isMobile: size.phone, hasTouch: size.phone, deviceScaleFactor: 1, acceptDownloads: true });
      await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
      const page = await ctx.newPage();
      await page.addInitScript((choice) => window.localStorage.setItem("bg-theme", choice), theme === "dark" ? "dusk" : "noon");
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
      await installFakeDb(page, { node_types: nodeTypes, profiles: [AMARA, PRIYA, TOM], builds: [posted], build_nodes: nodes, build_sessions: buildSessions, build_media: media, build_comments: COMMENTS });
      await servePictures(page);
      await signIn(page);
      await page.goto(`/b2/${posted.slug}`, { waitUntil: "load" });
      await page.waitForSelector('[data-testid="build-title-block"], [data-testid="build-phone-head"]', { timeout: 60_000 });
      await page.waitForTimeout(1500);

      const dock = page.getByTestId("build-action-dock");
      await expect(dock.getByRole("button", { name: "Copy", exact: true })).toBeVisible();

      // Download: the .md first, the file to import second, then the setup rows (the example build's repository is its setup).
      if (size.phone) {
        await page.getByTestId("build-download").dispatchEvent("click");
        const sheet = page.getByRole("dialog", { name: "Download" });
        await expect(sheet).toBeVisible();
        const rows = sheet.locator('[data-ui="phone-row"]');
        await expect(rows.first()).toBeVisible();
        expect((await rows.allTextContents()).map((text) => text.trim()).slice(0, 2)).toEqual(ROWS);
      } else {
        await page.getByTestId("build-download").focus();
        await page.keyboard.press("Enter");
        const items = page.getByRole("menuitem");
        await expect(items.first()).toBeVisible();
        expect((await items.allTextContents()).map((text) => text.trim()).slice(0, 3)).toEqual([...ROWS, "The setup, as a folder"]);
      }
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}/${size.name}-${theme}-download.png` });

      if (size.name === "1440" && theme === "light") {
        const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: ROWS[0] }).click()]);
        expect(download.suggestedFilename()).toBe(`${posted.slug}.md`);
        const file = readFileSync(await download.path(), "utf8");
        expect(file.startsWith("## What this file is\n")).toBe(true);
        expect(file.indexOf("## The post")).toBeLessThan(file.indexOf("## Build: Inheritance tax desk calculator"));

        await dock.getByRole("button", { name: "Copy", exact: true }).dispatchEvent("click");
        const words = await page.evaluate(() => navigator.clipboard.readText());
        expect(words.startsWith("Inheritance tax desk calculator\n")).toBe(true);
        expect(words).toContain("Step 3. iht-rules-2026-27.md\nThe 14 rules as a table, with sources");
        expect(words).not.toContain("What this file is");
        expect(words).not.toMatch(/^#|Text:|null/m);
      }
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
