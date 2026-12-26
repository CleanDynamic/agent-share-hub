// RP-10 Part 5: what reposts cost. Home with 20 reposts on it, each of another build's, asks for no more than Home with 20 builds plus two,
// and the session reader's code comes with the first press of a session. A post costs its own reads the first time one is on the page
// (its words, its likes, whether it is saved), so five reposts with words among them are measured against five ordinary posts among the
// builds, and ask for three more: the rest of their threads, the steps under them as they are now, and what the reader saved of the
// plain ones. The numbers are written to test-results/reposts/speed-*.json.
//
// Against an older copy of the site (E2E_BASE_URL), `RP10_BEFORE=1` counts its 20 builds only.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

import { readSample } from "./sample";
import { drawAll } from "./scenes";
import { DESKTOP, PHONE, openCommunity, openFollowing, type Community, type Size } from "./shared";

const OUT = "test-results/reposts";
const BEFORE = Boolean(process.env.RP10_BEFORE);
const HOW_MANY = 20;
const DAY = 24 * 60;

/** Twenty builds like the calculator, with steps of their own, posted by `owner` from `minutes` ago. */
async function twentyBuilds(owner: string, minutes: number) {
  const { BUILDS, CALCULATOR_ID, NODES, ago } = await readSample();
  const calculator = BUILDS.find((build) => build.id === CALCULATOR_ID)!;
  const steps = NODES.filter((node) => node.build_id === CALCULATOR_ID);
  const own = (n: number, id: string) => `${String(n + 10).padStart(2, "0")}${id.slice(2)}`;
  const builds = Array.from({ length: HOW_MANY }, (_, n) => ({ ...calculator, id: own(n, CALCULATOR_ID), slug: `calculator-${n}`, title: `Calculator ${n}`, creator_id: owner, created_at: ago(minutes + n), published_at: ago(minutes + n) }));
  const nodes = builds.flatMap((build, n) => steps.map((step) => ({ ...step, id: own(n, step.id), build_id: build.id, parent_id: step.parent_id && own(n, step.parent_id) })));
  return { builds, nodes, own };
}
type Start = NonNullable<NonNullable<Parameters<typeof openCommunity>[2]>["start"]>;

/** Every fourth is a post when there are posts: five of the twenty. */
const isPost = (posts: boolean, n: number) => posts && n % 4 === 3;
const postId = (n: number) => `c1${String(n).padStart(6, "0")}-0000-4000-8000-000000000001`;

/** Twenty builds by someone Kit follows, and nothing else in Following; or fifteen, and five ordinary posts about a build. */
async function builds(withPosts: boolean): Promise<Start> {
  const { AMARA, ANA, attachment, post } = await readSample();
  const made = await twentyBuilds(AMARA.id, 60);
  const about = made.builds.filter((_, n) => isPost(withPosts, n));
  return {
    builds: made.builds.map((build) => (about.includes(build) ? { ...build, published_at: null } : build)),
    nodes: made.nodes,
    reposts: [],
    posts: about.map((_, n) => post(postId(n), ANA, 5 + n, `Worth reading, number ${n}.`)),
    attachments: about.map((build, n) => attachment(postId(n), 0, { kind: "build", build_id: build.id })),
  };
}
/** Twenty reposts of twenty builds by someone Kit doesn't follow: whole builds, steps and sessions, and five steps with words over them. */
async function reposts(withWords: boolean): Promise<Start> {
  const { ANA, MAYA, SESSION, STEP, TOM, chain, post, repost } = await readSample();
  const made = await twentyBuilds(MAYA.id, 30 * DAY);
  const over = chain("step").attachments.find((row) => row.role === "original")!;
  const reposted: ReturnType<typeof repost>[] = [];
  const posts: ReturnType<typeof post>[] = [];
  const attachments: (typeof over)[] = [];
  made.builds.forEach((build, n) => {
    const node_id = made.own(n, STEP[9]);
    if (isPost(withWords, n)) {
      posts.push(post(postId(n), ANA, 5 + n, `Worth reading, number ${n}.`, { is_repost: true, client_id: postId(n) }));
      attachments.push({ ...over, post_id: postId(n), build_id: build.id, node_id });
    } else if (n % 3 === 0) reposted.push(repost(TOM, 5 + n, { target_kind: "build", build_id: build.id }));
    else if (n % 3 === 1) reposted.push(repost(TOM, 5 + n, { target_kind: "step", build_id: build.id, node_id }));
    else reposted.push(repost(TOM, 5 + n, { target_kind: "session", build_id: build.id, session_key: SESSION.engine }));
  });
  return { builds: made.builds, nodes: made.nodes, reposts: reposted, posts, attachments };
}

/** What one opening of Following asks the database for: until it is still, and again once every card has been on the screen. */
async function cost(browser: Browser, size: Size, start: Start): Promise<{ opened: string[]; read: string[]; pictures: number; cards: number }> {
  const { ctx, page, errors }: Community = await openCommunity(browser, size, { start });
  const asked: string[] = [];
  let pictures = 0;
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "OPTIONS") return;
    if (/\/(rest|functions)\/v1\//.test(url.pathname)) asked.push(`${request.method()} ${url.pathname.replace(/^.*\/v1\//, "")}`);
    else if (/\/storage\/v1\//.test(url.pathname)) pictures += 1;
  });
  const still = async () => {
    let was = -1;
    while (was !== asked.length) {
      was = asked.length;
      await page.waitForTimeout(1_000);
    }
  };
  await page.goto("/?tab=following", { waitUntil: "load" });
  await expect(page.getByTestId("home-feed-item").first()).toBeVisible({ timeout: 60_000 });
  await still();
  const opened = [...asked];
  await drawAll(page);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await still();
  const cards = await page.getByTestId("home-feed-item").count();
  expect(errors).toEqual([]);
  await ctx.close();
  return { opened: opened.sort(), read: asked.sort(), pictures, cards };
}

const save = (name: string, what: unknown) => {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(`${OUT}/speed-${name}.json`, JSON.stringify(what, null, 1));
};

for (const size of [DESKTOP, PHONE]) {
  for (const [name, posts, more] of [["plain", false, 2], ["with-words", true, 3]] as const) {
    test(`Home with 20 reposts asks for no more than without them plus ${more}, ${name}, ${size.name}`, async ({ browser }) => {
      test.setTimeout(150_000);
      const without = await cost(browser, size, await builds(posts));
      if (BEFORE) return save(`before-${name}-${size.name}`, { without });
      const withReposts = await cost(browser, size, await reposts(posts));
      save(`after-${name}-${size.name}`, { without, withReposts });
      expect([without.cards, withReposts.cards]).toEqual([HOW_MANY, HOW_MANY]);
      const all = `without:\n${without.read.join("\n")}\n\nwith:\n${withReposts.read.join("\n")}`;
      expect(withReposts.opened.length, all).toBeLessThanOrEqual(without.opened.length + more);
      expect(withReposts.read.length, all).toBeLessThanOrEqual(without.read.length + more);
    });
  }
}

test("the session reader's code comes with the first press, and not before", async ({ browser }) => {
  test.skip(BEFORE);
  test.setTimeout(150_000);
  const { ctx, page, errors } = await openCommunity(browser, DESKTOP);
  const code = readerCode(page);
  await openFollowing(page);
  await drawAll(page);
  expect(code()).toEqual([]);
  const card = page.getByTestId("words-card").filter({ has: page.getByTestId("original-session") }).first();
  await card.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await card.getByTestId("original-session").getByRole("button").first().click();
  await expect(page.getByTestId("session-viewer")).toBeVisible();
  expect(code()).toContain("SessionScroll.tsx");
  expect(errors).toEqual([]);
  await ctx.close();
});

/** The reader's own files, as the page asks for them. */
function readerCode(page: Page): () => string[] {
  const files: string[] = [];
  page.on("request", (request) => {
    const name = /\/sessionViewer\/((?:BuildViewers?|SessionViewer|SessionScroll|SessionBar|SessionSteps)\.tsx)/.exec(new URL(request.url()).pathname)?.[1];
    if (name && !files.includes(name)) files.push(name);
  });
  return () => files;
}
