// RT-10: a Claude Code session, zipped with its subagents' logs, is dropped on /compose/start. The file is read by the function's own
// code, reviewed, and lands in the composer as a session whose first step holds a card for each subagent it started. It needs
// the dev server.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { writeZip } from "../../src/lib/build/zip";
import { readIntakeFile } from "../../supabase/functions/_shared/intake/read-file.ts";

const FIXTURE = join(process.cwd(), "supabase/functions/_shared/intake/readers/fixtures/claude-code-2.1.353");
const FILES = ["session.jsonl", "subagents/agent-a1f0.jsonl", "subagents/agent-b2e9.jsonl", "tool-results/toolu_t9.txt"];

for (const phone of [false, true]) {
  test(`a Claude Code session with its subagent files, on ${phone ? "a phone" : "a computer"}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, colorScheme: "dark" });
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const db = await installFakeDb(page, draftSeed("iht"), {
      functions: {
        "parse-transcript": (body) => {
          const read = readIntakeFile(String(body.raw_text), { session_id: "5e551000-0000-4000-8000-000000000010" }, new Set());
          if (read.kind !== "read") throw new Error("refused");
          return read.result;
        },
      },
    });
    await signIn(page);
    await page.goto("/compose/start", { waitUntil: "load" });
    await page.getByRole("button", { name: "Choose a file" }).waitFor({ timeout: 90_000 });

    // As a session folder is saved on a computer: everything under the session's own name.
    const encoder = new TextEncoder();
    const zip = writeZip(FILES.map((name) => ({ path: `bakery/${name}`, data: encoder.encode(readFileSync(join(FIXTURE, name), "utf8")) })));
    await page.locator('input[type="file"][accept*=".jsonl"]').setInputFiles({ name: "bakery.zip", mimeType: "application/zip", buffer: Buffer.from(zip) });

    const review = page.locator('[data-visual-slot="intake-proposal"]');
    await expect(review).toContainText("3 prompts");
    await expect(review).toContainText("2 subagents");
    await expect(review).toContainText("becomes a session in the build");
    await expect(review).toContainText("not added. They stay in your file.");
    await page.screenshot({ path: test.info().outputPath("review.png"), fullPage: true });
    await page.getByRole("button", { name: phone ? "Make the build" : /^Add \d+ to the draft$/ }).click();

    await expect(page).toHaveURL(/\/compose\/[0-9a-f-]{36}$/);
    await page.getByTestId("sandbox-build-head-row").or(page.getByTestId("step-card")).first().waitFor({ timeout: 90_000 });
    const nodes = db.tables.get("build_nodes") ?? [];
    const agents = nodes.filter((node) => (node.payload as { subagent?: boolean }).subagent && node.build_id === new URL(page.url()).pathname.split("/").pop());
    expect(agents).toHaveLength(2);
    for (const agent of agents) await expect(page.getByText(String(agent.title)).first()).toBeVisible();
    await page.screenshot({ path: test.info().outputPath("composer.png"), fullPage: true });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
