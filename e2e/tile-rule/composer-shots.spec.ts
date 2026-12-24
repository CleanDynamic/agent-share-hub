// TR-10's pictures: the composer on the CLI build with the text and command types live, at the four widths in both themes, into
// design/audits/tr/tr-10/. The dev page holds no Add menu, so these are taken on the real composer. They are pictures, not checks (the
// walk checks), so they are registered only when asked for:
//
//   TR_SHOTS=1 npx playwright test e2e/tile-rule/composer-shots.spec.ts --project=desktop --no-deps --trace off
import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { installFakeDb } from "../a11y/fakeDb";
import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";
import { draftSeed } from "../map-visualiser/composer";
import { signIn } from "../pagestate/network";

const OUT = "design/audits/tr/tr-10";
const cli = MAP_VISUALISER_BUILDS["cli-plain"];
const COMMAND_54 = cli.nodes.find((node) => node.type === "command" && (node.payload as { end?: { code?: number } } | null)?.end?.code === 1)?.id as string;

if (process.env.TR_SHOTS) {
  mkdirSync(OUT, { recursive: true });
  for (const theme of ["noon", "dusk"]) {
    for (const width of [1440, 1180, 900, 390]) {
      test(`${theme} ${width}`, async ({ browser }) => {
        test.setTimeout(120_000);
        const phone = width === 390;
        const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce", hasTouch: phone, isMobile: phone });
        const page = await ctx.newPage();
        await page.addInitScript((name) => window.localStorage.setItem("bg-theme", name), theme);
        const seed = draftSeed("cli-plain") as Record<string, Record<string, unknown>[]>;
        const like = seed.node_types.find((row) => row.key === "code");
        await installFakeDb(page, { ...seed, node_types: [...seed.node_types, ...["text", "command"].map((key) => ({ ...like, key, label: key, category: "artefact", is_active: true }))] });
        await servePictures(page);
        await signIn(page);
        await page.goto(`/compose/${cli.build.id}`, { waitUntil: "load" });
        const piece = page.locator(`[data-testid="output-tile"][data-skel-id="${COMMAND_54}"]`);
        await page.getByTestId("step-card").or(page.locator("[data-node-id]")).first().waitFor({ timeout: 60_000 });
        // A phone opens with every session but the first folded.
        if (phone) await page.getByRole("button", { name: "Expand Session 3" }).click();
        await piece.waitFor({ timeout: 10_000 });
        const shot = async (name: string) => {
          await page.waitForTimeout(400);
          await page.screenshot({ path: `${OUT}/cli-${name}-${theme}-${width}.png` });
        };
        // 5.4 above 5.3, from its own menu: its number is 5.3 now, and Details says what it was.
        await piece.scrollIntoViewIfNeeded();
        await piece.getByRole("button", { name: "5.4 options" }).click();
        await shot("piece-menu");
        await page.getByRole("menuitem", { name: /^Move up/ }).click();
        await expect(piece).toHaveAttribute("aria-label", /^5\.3 /);
        if (!phone) await piece.click({ position: { x: 200, y: 20 } });
        await shot("moved");
        if (phone) return void (await ctx.close());
        // Add, with that piece picked: what goes inside Step 5, and the command's own screen.
        await page.getByRole("button", { name: "Add step" }).nth(2).click();
        const menu = page.getByRole("menu", { name: "Add step" });
        await shot("add-menu");
        await menu.getByRole("menuitem", { name: /^Command/ }).click();
        await page.getByTestId("add-command-dialog").waitFor();
        await shot("add-command");
        await ctx.close();
      });
    }
  }
}
