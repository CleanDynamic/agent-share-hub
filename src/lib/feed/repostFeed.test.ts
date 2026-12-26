// RP-03: the feed's rules (design/reference/reposts/README.md, "The feed's rules"), 1 to 7, over the sample community's rows as
// get_build_feed answers them, through `getBuildFeed` and Home's model.
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AMARA, ANA, CALCULATOR_ID, KIT, LEE, NODES, NOW, POST, POSTS, REPOSTS, SESSION, STEP, TOM, ago, calculator, repostsDatabase, scottish } from "@/dev/fixtures/reposts";
import { repostLine } from "@/lib/reposts/line";
import { forgetReposts, repostsKnown } from "@/lib/reposts/live";
import type { RepostRow } from "@/lib/reposts/types";
import { homeItemOf, broughtBy, filterKind, matchesFilter, type HomeFeedItem } from "@/pages/site/home/homeModel";
import { homePostItemOf } from "@/pages/site/home/homeTopics";

const db = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: db.rpc, from: vi.fn() } }));

import { getBuildFeed, type BuildFeedPage } from "./getBuildFeed";
import { mergeFollowing } from "./followingFeed";

const serve = (start: Parameters<typeof repostsDatabase>[0] = {}) => {
  const sample = repostsDatabase(start);
  db.rpc.mockImplementation(async (name: "get_build_feed", args: Record<string, unknown>) => ({ data: sample.rpcs[name](args), error: null }));
  return sample;
};
const row = (person: { id: string }, minutes: number, what: Partial<RepostRow> & Pick<RepostRow, "target_kind" | "target_key">): RepostRow => ({ id: `${person.id}-${what.target_key}`, user_id: person.id, build_id: null, session_key: null, node_id: null, post_id: null, created_at: ago(minutes), first_at: ago(minutes), undone_at: null, ...what });
const ofBuild = (person: { id: string }, minutes: number) => row(person, minutes, { target_kind: "build", target_key: `build:${CALCULATOR_ID}`, build_id: CALCULATOR_ID });

/** What Home draws for the page, newest first. */
const drawn = (page: BuildFeedPage): HomeFeedItem[] =>
  [
    ...page.items.map((item) => homeItemOf(item, { details: new Map(), engagement: () => undefined, reason: () => "Following" })),
    ...page.postItems.map((entry) => homePostItemOf(entry, undefined, NOW, () => "Following")),
    ...(page.pieces ?? []).map((piece): HomeFeedItem => ({ kind: "piece", key: piece.key, at: piece.at, piece })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
const following = async (start?: Parameters<typeof repostsDatabase>[0]) => {
  serve(start);
  return getBuildFeed({ onlyFollowing: true });
};
const calculatorIn = (page: BuildFeedPage) => page.items.filter((item) => item.build.id === CALCULATOR_ID);

beforeEach(() => {
  forgetReposts();
  db.rpc.mockReset();
});

describe("the feed's rules", () => {
  it("1: newest first, at the time it was reposted, with the original's own date on the card", async () => {
    const page = await following();
    const times = drawn(page).map((item) => Date.parse(item.at));
    expect(times).toEqual([...times].sort((a, b) => b - a));
    const [build] = calculatorIn(page);
    expect(build.at).toBe(ago(6));
    expect(build.build.published_at).toBe(calculator.published_at);
    const request = page.postItems.find((entry) => entry.postId === POST.help)!;
    expect(request).toMatchObject({ kind: "post", at: ago(125), postedAt: ago(180) });
    const card = homePostItemOf(request, undefined, NOW);
    expect(card.kind === "topic" && card.card.age).toBe("3h");
  });

  it("2: one thing is one card, at its newest repost, with everyone who passed it on in the line", async () => {
    const page = await following();
    expect(calculatorIn(page)).toHaveLength(1);
    const [build] = calculatorIn(page);
    expect(build.reposted).toMatchObject({ count: 3, people: [{ id: TOM.id }, { id: LEE.id }, { id: ANA.id }] });
    expect(repostLine(build.reposted!, {})?.text).toBe("Tom Okafor and 2 others reposted");
  });

  it("3: an original there anyway and under a day old only gains the line, and doesn't move", async () => {
    // The rebuild is Priya's, whom Kit follows, posted five hours ago and reposted an hour later.
    const page = await following();
    const rebuilds = page.items.filter((item) => item.build.id === scottish.id);
    expect(rebuilds).toHaveLength(1);
    expect(rebuilds[0]).toMatchObject({ kind: "rebuild", at: scottish.published_at, reposted: { count: 1, people: [{ id: AMARA.id }] } });
    expect(rebuilds[0].key).not.toMatch(/^repost:/);
  });

  it("4: a build, a session of it and a step of it are three cards", async () => {
    const page = await following({
      reposts: [ofBuild(TOM, 6), row(TOM, 7, { target_kind: "session", target_key: `session:${CALCULATOR_ID}:${SESSION.engine}`, build_id: CALCULATOR_ID, session_key: SESSION.engine }), row(TOM, 8, { target_kind: "step", target_key: `step:${STEP[11]}`, build_id: CALCULATOR_ID, node_id: STEP[11] })],
    });
    expect(calculatorIn(page)).toHaveLength(1);
    expect(page.pieces?.map((piece) => piece.target)).toEqual([
      { kind: "session", buildId: CALCULATOR_ID, sessionKey: SESSION.engine },
      { kind: "step", buildId: CALCULATOR_ID, nodeId: STEP[11] },
    ]);
    expect(page.pieces?.[0]).toMatchObject({ builder: { id: AMARA.id }, build: { slug: calculator.slug, postedAt: calculator.published_at } });
  });

  it("5: reposts with words are never merged", async () => {
    const page = await following();
    const words = POSTS.filter((post) => post.is_repost && post.parent_id === null);
    expect(words.length).toBeGreaterThan(1);
    for (const post of words) expect(page.postItems.filter((entry) => entry.postId === post.id)).toHaveLength(1);
  });

  it("6: reposting again within a day keeps the first time", () => {
    const sample = serve({ reposts: [] });
    const press = (on: boolean) => sample.rpcs.toggle_repost({ _kind: "build", _build: CALCULATOR_ID, _on: on });
    press(true);
    const first = sample.tables.reposts[0].first_at;
    press(false);
    press(true);
    expect(sample.tables.reposts).toHaveLength(1);
    expect(sample.tables.reposts[0]).toMatchObject({ first_at: first, undone_at: null });
  });

  it("7: the line takes the place of the card's reason", async () => {
    const items = drawn(await following());
    for (const item of items) {
      if (item.kind === "piece" || item.kind === "reply_group") continue;
      expect(item.reason ?? null).toBe(item.reposted ? null : "Following");
    }
    expect(items.some((item) => "reason" in item && item.reason === "Following")).toBe(true);
  });

  it("8: a filter shows a plain repost with what it passes on", async () => {
    const theirs = { ...NODES.find((node) => node.id === STEP[9])!, id: `${STEP[9].slice(0, -4)}5c07`, build_id: scottish.id };
    const items = drawn(await following({ nodes: [...NODES, theirs], reposts: [...REPOSTS, row(LEE, 9, { target_kind: "step", target_key: `step:${theirs.id}`, build_id: scottish.id, node_id: theirs.id })] }));
    const under = (filter: "builds" | "rebuilds" | "asks") => items.filter((item) => matchesFilter(filterKind(item), filter)).map((item) => item.key);
    expect(under("asks")).toContain(`repost:post:${POST.help}:${ago(125)}`);
    expect(under("builds")).toEqual(expect.arrayContaining([`repost:build:${CALCULATOR_ID}:${ago(6)}`, `repost:step:${STEP[11]}:${ago(60)}`]));
    // A step of a rebuild goes where the rebuild goes.
    expect(under("rebuilds")).toContain(`repost:step:${theirs.id}:${ago(9)}`);
  });
});

describe("what else the feed says", () => {
  it("Everyone holds no plain repost, and no line", async () => {
    serve();
    const page = await getBuildFeed();
    expect(page.pieces).toEqual([]);
    for (const item of [...page.items, ...page.postItems]) {
      expect(item.key).not.toMatch(/^repost:/);
      expect("reposted" in item).toBe(false);
    }
  });

  it("says reposts are there the moment a row carries their columns, and nothing from a row that doesn't", async () => {
    await following();
    expect(repostsKnown()).toBe(true);
    forgetReposts();
    const sample = repostsDatabase();
    db.rpc.mockImplementation(async (_name: string, args: Record<string, unknown>) => ({ data: sample.rpcs.get_build_feed(args).map(({ repost_target_kind, ...rest }) => (void repost_target_kind, rest)), error: null }));
    await getBuildFeed();
    expect(repostsKnown()).toBeNull();
  });

  it("knows what the reader's own repost brought", async () => {
    const page = await following({ reposts: [ofBuild(KIT, 1), ofBuild(TOM, 6)] });
    const [build] = calculatorIn(page);
    expect(broughtBy(build, KIT.id)).toBe(true);
    expect(broughtBy(build, TOM.id)).toBe(false);
    expect(repostLine(build.reposted!, { me: KIT.id })?.text).toBe("You and Tom Okafor reposted");
  });

  it("keeps the pieces when followed topics are merged in, and never shows a reposted build a second time", async () => {
    const page = await following();
    const merged = mergeFollowing(page, { items: calculatorIn(page).map((item) => ({ ...item, key: "topic", at: ago(5) })), nextBefore: null });
    expect(calculatorIn(merged)).toHaveLength(1);
    expect(merged.pieces).toEqual(page.pieces);
  });

  it("drops a repost whose row doesn't say what it needs", async () => {
    const sample = repostsDatabase();
    db.rpc.mockImplementation(async (_name: string, args: Record<string, unknown>) => ({ data: sample.rpcs.get_build_feed(args).map((one) => (one.item_kind === "repost" ? { ...one, reposters: null } : one)), error: null }));
    const page = await getBuildFeed({ onlyFollowing: true });
    expect([...page.items, ...page.postItems, ...(page.pieces ?? [])].some((item) => item.key.startsWith("repost:"))).toBe(false);
  });
});
