// WD-12 Part 4: Add code ("Where does it go?") and the code prompt window, into design/audits/wd/wd-12/, at 1440 and 390, both themes.
//   E2E_BASE_URL=http://127.0.0.1:8080 npx playwright test -c e2e/wd/playwright.wd.config.ts film-add-code
import { test } from "@playwright/test";

import { openWindow } from "./open";

const OUT = "design/audits/wd/wd-12";
const CODE = ["export function Search({ items }: Props) {", "  const [text, setText] = useState(", "    localStorage.getItem('search'));", "  // TypeError: null.toLowerCase", "  const shown = items.filter((i) =>", "    i.name.toLowerCase().includes(text.toLowerCase()));"].join("\n");

for (const theme of ["dusk", "exhibition"]) {
  for (const width of [1440, 390]) {
    const at = `${theme}-${width}`;
    test(`add code ${at}`, async ({ page }) => {
      await openWindow(page, "/dev/kit/pages/sandbox?build=wd&window=code-where", theme, width);
      await page.screenshot({ path: `${OUT}/add-code-${at}.png` });
    });
    test(`step 4, code prompt ${at}`, async ({ page }) => {
      await openWindow(page, "/dev/kit/pages/sandbox?build=wd&window=code-new", theme, width);
      await page.getByLabel("Code", { exact: true }).fill(CODE);
      await page.getByRole("radio", { name: "Part of a file" }).click();
      await page.screenshot({ path: `${OUT}/code-prompt-${at}.png` });
      await page.getByTestId("modal-body").evaluate((el) => el.scrollTo(0, el.scrollHeight));
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${OUT}/code-prompt-lower-${at}.png` });
    });
  }
}
