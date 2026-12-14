// MV-00: serves the Map visualiser builds' pictures (`./pictures/`) and signs their storage paths, as
// e2e/build-page/storage.ts does for BP. Register it after the fake database, so it is asked first.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Page } from "@playwright/test";

const DIR = resolve(process.cwd(), "e2e/fixtures/map-visualiser/pictures") + "/";

export async function servePictures(page: Page) {
  await page.route(/\/storage\/v1\//, async (route) => {
    const url = new URL(route.request().url());
    const name = url.pathname.split("/").pop() ?? "";
    if (route.request().method() === "POST" && url.pathname.includes("/object/sign/")) {
      const rest = url.pathname.split("/object/sign/")[1];
      return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ signedURL: `/object/sign/${rest}?token=t` }) });
    }
    if (/\.(jpg|jpeg|png)$/.test(name)) {
      try {
        return route.fulfill({ status: 200, contentType: "image/jpeg", headers: { "access-control-allow-origin": "*" }, body: readFileSync(DIR + name) });
      } catch {
        /* not one of ours: fall through */
      }
    }
    return route.fallback();
  });
}
