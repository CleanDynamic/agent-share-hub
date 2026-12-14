// MV-07 to MV-09: the composer on one of the Map visualiser builds, its Map tab open. No test of its own.
import type { Page } from "@playwright/test";

import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { MAP_VISUALISER_BUILDS, seedFor, type MapVisualiserName } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

/** The fixture as a draft of the signed-in builder's, so the composer opens it for editing. */
export function draftSeed(name: MapVisualiserName) {
  const seed = seedFor(name);
  return { ...seed, builds: (seed.builds as Record<string, unknown>[]).map((row) => ({ ...row, status: "draft", published_at: null })) };
}

/** The composer on the fixture, its Map tab open (made first when the draft has none). */
export async function openComposerMap(page: Page, name: MapVisualiserName) {
  const db = await installFakeDb(page, draftSeed(name));
  await servePictures(page);
  await signIn(page);
  await page.goto(`/compose/${MAP_VISUALISER_BUILDS[name].build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
  await page.getByRole("button", { name: "Map", exact: true }).first().click();
  const create = page.getByRole("button", { name: "Create a map" });
  const map = page.getByRole("region", { name: "Map of the build" });
  await create.or(map).first().waitFor({ timeout: 30_000 });
  if (await create.isVisible()) await create.click();
  await map.waitFor({ timeout: 30_000 });
  await page.waitForTimeout(600);
  return { db, map };
}

