// TR-00 Part 3: a contact sheet, one frame of the walk beside the picture it is compared against, so a review opens one image per
// picture. Drawn with the browser the walk already has: the two images side by side on a blank page, then a screenshot. No new
// dependency. The images are read from disk and shown as data URLs; nothing is fetched.
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import type { Browser } from "@playwright/test";

/** The pictures every frame is compared against. */
export const PICTURES = "design/reference/tile-rule/pictures";

const dataUrl = (path: string): string => `data:image/${extname(path) === ".png" ? "png" : "jpeg"};base64,${readFileSync(path).toString("base64")}`;
const escape = (text: string): string => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

/**
 * Writes `out`: the frame (left, "Frame") beside the picture (right, "Picture"), each scaled to `width` CSS pixels wide. A missing
 * frame is drawn as a labelled gap, so a sheet still shows what the walk has not taken yet.
 */
export async function contactSheet(browser: Browser, { frame, picture, out, label, width = 720 }: { frame: string | null; picture: string; out: string; label: string; width?: number }): Promise<void> {
  const ctx = await browser.newContext({ viewport: { width: width * 2 + 72, height: 600 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const cell = (title: string, path: string | null) =>
    `<figure><figcaption>${escape(title)}</figcaption>${path ? `<img src="${dataUrl(path)}">` : `<div class="gap">Not taken yet</div>`}</figure>`;
  await page.setContent(
    `<!doctype html><html><head><style>
      body { margin: 0; padding: 24px; background: #18181a; color: #ddd; font: 14px/1.4 system-ui, sans-serif; }
      h1 { margin: 0 0 16px; font-size: 16px; font-weight: 600; }
      main { display: flex; gap: 24px; align-items: flex-start; }
      figure { margin: 0; width: ${width}px; }
      figcaption { margin-bottom: 8px; color: #aaa; }
      img { display: block; width: 100%; height: auto; }
      .gap { height: 240px; display: flex; align-items: center; justify-content: center; border: 1px dashed #555; color: #888; }
    </style></head><body><h1>${escape(label)}</h1><main>${cell("Frame", frame)}${cell("Picture", picture)}</main></body></html>`,
    { waitUntil: "load" },
  );
  await page.screenshot({ path: out, fullPage: true, type: out.endsWith(".png") ? "png" : "jpeg", ...(out.endsWith(".png") ? null : { quality: 85 }) });
  await ctx.close();
}
