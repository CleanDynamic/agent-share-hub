// WD-02 Part 2: the site before and after `--r-control` went from 18px to 6px. The seven pages, at 1440 and 390, in Dusk and
// Exhibition, from two servers: BEFORE (a worktree of the commit before the change) and AFTER (this branch). Top of the page
// only, one screen, JPEG quality 85, into design/audits/wd/wd-02/site/<before|after>/<page>-<theme>-<width>.jpg.
//
//   E2E_BEFORE_URL=http://127.0.0.1:8081 E2E_BASE_URL=http://127.0.0.1:8080 \
//     npx playwright test -c e2e/wd/playwright.wd.config.ts site-before-after [--grep <page>]
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "@playwright/test";

import { MATRIX, type MatrixPage, type Variant } from "../a11y/matrix";
import { openPage } from "../a11y/harness";

const SERVERS = {
  before: process.env.E2E_BEFORE_URL ?? "http://127.0.0.1:8081",
  after: process.env.E2E_BASE_URL ?? "http://127.0.0.1:8080",
} as const;
const OUT = resolve(process.cwd(), "design/audits/wd/wd-02/site");
const byName = (name: string): MatrixPage => MATRIX.find((page) => page.name === name) as MatrixPage;

/** The seven pages. The build page and the composer are dev kit pages drawn from sample data (the BP fixture's data is held in e2e/build-page/build.ts and needs the real route and its network; the kit pages draw the same components). */
export const PAGES: Record<string, MatrixPage> = {
  home: byName("Home (signed in)"),
  builds: byName("Builds table"),
  build: byName("Build steps"),
  composer: byName("Editor (existing)"),
  openbuilds: byName("OpenBuilds feed"),
  library: byName("Library"),
  settings: byName("Settings appearance"),
};

const THEMES = [
  { theme: "dark", name: "dusk" },
  { theme: "light", name: "exhibition" },
] as const;

for (const phase of ["before", "after"] as const) {
  for (const [slug, entry] of Object.entries(PAGES)) {
    for (const { theme, name } of THEMES) {
      for (const width of [1440, 390] as const) {
        test(`site/${phase}/${slug}/${name}/${width}`, async ({ browser }) => {
          const context = await browser.newContext({ baseURL: SERVERS[phase] });
          const page = await context.newPage();
          const variant: Variant = { theme, width };
          const { boundary } = await openPage(page, entry, variant);
          if (boundary) throw new Error(`${slug} showed the error boundary`);
          mkdirSync(`${OUT}/${phase}`, { recursive: true });
          const path = `${OUT}/${phase}/${slug}-${name}-${width}.jpg`;
          await page.screenshot({ path, type: "jpeg", quality: 85 });
          console.log(`filmed ${phase} ${slug} ${name} ${width}`);
          await context.close();
        });
      }
    }
  }
}
