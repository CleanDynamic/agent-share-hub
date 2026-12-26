// RP-03: what the reposts walks share: the sample community (src/dev/fixtures/reposts/) behind the real site, signed in as Kit or as `reader`, on
// the sample's own day. Presses change it as the database would. Nothing reaches the live project.
import { expect, type Browser, type BrowserContext, type Locator, type Page } from "@playwright/test";

import type { repostsDatabase } from "../../src/dev/fixtures/reposts";
import { installFakeDb, type FakeDb } from "../a11y/fakeDb";
import { servePictures } from "../build-page/storage";
import { signIn } from "../pagestate/network";
import { readSample } from "./sample";

type Row = Record<string, unknown>;
export type Theme = "dusk" | "noon";
export interface Size {
  name: "desktop" | "phone";
  width: number;
  height: number;
  phone: boolean;
}
export const DESKTOP: Size = { name: "desktop", width: 1440, height: 900, phone: false };
export const PHONE: Size = { name: "phone", width: 390, height: 844, phone: true };
export const SIZES: readonly Size[] = [DESKTOP, PHONE];
export const sizeOf = (width: number): Size => (width < 768 ? { ...PHONE, width } : { ...DESKTOP, width });

export interface Community {
  ctx: BrowserContext;
  page: Page;
  db: FakeDb;
  sample: ReturnType<typeof repostsDatabase>;
  /** Every request body and answer that went over the wire, for the tests that look for a draft in it. */
  sent: { url: string; answer: string }[];
  errors: string[];
}

/** RP-09: which rows of a table the reader may read, as row security says. */
type Reads = Record<string, (row: Row) => boolean>;
const rowsOf = (db: FakeDb, reads: Reads, table: string): Row[] => (db.tables.get(table) ?? []).filter(reads[table] ?? (() => true));

/** A post as the site reads it: with its author, its work and its spaces. */
const postShape = (reads: Reads) => (row: Row, db: FakeDb): Row => ({
  ...row,
  replies: rowsOf(db, reads, "openbuild_posts").filter((one) => one.parent_id === row.id && !one.thread_position).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))).map((one) => postShape(reads)(one, db)),
  author: (db.tables.get("profiles") ?? []).find((person) => person.id === row.author_id) ?? null,
  attachments: rowsOf(db, reads, "post_attachments").filter((one) => one.post_id === row.id),
  post_spaces: (db.tables.get("post_spaces") ?? []).filter((one) => one.post_id === row.id).map((one) => ({ space_id: one.space_id, space: (db.tables.get("spaces") ?? []).find((space) => space.id === one.space_id) ?? null })),
});

/** A piece of work as the build page reads who shared it: with its post (`listTopicsAbout`). */
const attachmentShape = (reads: Reads) => (row: Row, db: FakeDb): Row => {
  const post = rowsOf(db, reads, "openbuild_posts").find((one) => one.id === row.post_id);
  return { ...row, post: post ? postShape(reads)(post, db) : null };
};

/** A build as the site reads it: with its builder, whom the cards call `creator` and the build page `maker`. */
const buildShape = (row: Row, db: FakeDb): Row => {
  const builder = (db.tables.get("profiles") ?? []).find((person) => person.id === row.creator_id) ?? null;
  return { ...row, creator: builder, maker: builder };
};

/** A step as Attach work's menu reads it: with its build. */
const nodeShape = (reads: Reads) => (row: Row, db: FakeDb): Row => ({ ...row, build: rowsOf(db, reads, "builds").find((build) => build.id === row.build_id) ?? null });

/** RP-08: a comment as the site reads it: with its author, and its work with the build it is from, which row-level security keeps to a draft's own builder. */
const commentShape = (reads: Reads) => (row: Row, db: FakeDb): Row => ({
  ...row,
  author: (db.tables.get("profiles") ?? []).find((person) => person.id === row.author_id) ?? null,
  work: (db.tables.get("build_comment_work") ?? [])
    .filter((one) => one.comment_id === row.id)
    .map((one) => ({ ...one, build: rowsOf(db, reads, "builds").find((build) => build.id === one.build_id) ?? null })),
});

const profileShape = (row: Row, db: FakeDb): Row => ({ ...row, viewer_follow: (db.tables.get("follows") ?? []).filter((one) => one.following_id === row.id) });

export async function openCommunity(
  browser: Browser,
  size: Size,
  options: { theme?: Theme; reader?: string | null; start?: Parameters<typeof repostsDatabase>[0]; seed?: Record<string, Row[]>; functions?: Record<string, (body: Row) => unknown>; scale?: number; touch?: boolean } = {},
): Promise<Community> {
  const { KIT, NOW, REPOSTS_SEED, SPACE, repostsDatabase } = await readSample();
  const reader = options.reader === undefined ? KIT.id : options.reader;
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: options.scale ?? 1, isMobile: size.phone, hasTouch: options.touch ?? size.phone, reducedMotion: "reduce", colorScheme: options.theme === "noon" ? "light" : "dark" });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 300)));
  await page.clock.setFixedTime(new Date(NOW));
  await page.addInitScript((theme) => localStorage.setItem("bg-theme", theme), options.theme ?? "dusk");
  if (reader) await signIn(page, reader);

  const { builds, build_nodes: nodes } = (options.seed ?? {}) as { builds?: never[]; build_nodes?: never[] };
  const sample = repostsDatabase({ builds, nodes, ...options.start }, reader ?? "");
  const reads = sample.reads as unknown as Reads;
  const seed = structuredClone(REPOSTS_SEED) as Record<string, Row[]>;
  seed.space_members ??= [{ id: "m1", user_id: KIT.id, space_id: SPACE.id, role: "member", invited: false, space: { ...(seed.spaces[0] as Row) } }];
  const db = await installFakeDb(page, { ...seed, ...options.seed }, { rpcs: sample.rpcs, functions: { "check-post": () => ({ ok: true, found: [], unchecked: [] }), ...options.functions }, reads, shapes: { openbuild_posts: postShape(reads), post_attachments: attachmentShape(reads), builds: buildShape, build_nodes: nodeShape(reads), profiles: profileShape, build_comments: commentShape(reads) } });
  // The answers and the tables are one set of rows, so what a press writes is there on the next read.
  db.tables.set("reposts", sample.tables.reposts as unknown as Row[]);
  db.tables.set("builds", sample.tables.builds as unknown as Row[]);
  db.tables.set("build_nodes", sample.tables.nodes as unknown as Row[]);
  db.tables.set("user_blocks", sample.tables.blocks as unknown as Row[]);
  db.tables.set("openbuild_posts", sample.tables.posts as unknown as Row[]);
  db.tables.set("post_attachments", sample.tables.attachments as unknown as Row[]);
  db.tables.set("build_comments", sample.tables.comments as unknown as Row[]);
  db.tables.set("build_comment_work", sample.tables.commentWork as unknown as Row[]);
  await servePictures(page);

  const sent: Community["sent"] = [];
  page.on("response", async (response) => {
    if (!/\/(rest|functions)\/v1\//.test(response.url())) return;
    sent.push({ url: response.url(), answer: await response.text().catch(() => "") });
  });
  return { ctx, page, db, sample, sent, errors };
}

/** Home on Following, with its first cards drawn. */
export async function openFollowing(page: Page): Promise<void> {
  await page.goto("/?tab=following", { waitUntil: "load" });
  await expect(page.getByTestId("repost-line").first()).toBeVisible({ timeout: 60_000 });
}
/** The repost window, its words, and the button that sends them. */
export const repostWindow = (page: Page) => page.getByTestId("repost-window");
export const words = (page: Page) => repostWindow(page).getByRole("textbox", { name: "Add your words" });
export const send = (page: Page) => repostWindow(page).locator("[data-repost-send]");
export const card = (page: Page | Locator, name: string) => page.locator(`[data-testid="words-card"][aria-label^="${name}:"]`);
export const arrows = (within: Page | Locator) => within.locator('[data-engagement-action="repost"]');
/** Opens the window from a card's own row. */
export async function pressRepost(within: Page | Locator): Promise<void> {
  const button = arrows(within).first();
  await button.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await button.click();
}
/** What the site just said, in its toast. */
export const said = (page: Page, words: string) => expect(page.locator("[data-sonner-toast] [data-title]", { hasText: words }).first()).toBeVisible();
/** Nothing on the page is wider than its window. */
export const noSideways = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
