// =============================================================================
// buildgallery — mcp tests (RE-17: what's new, and collections)
// =============================================================================
// Run with the rest of the mcp tests (see index.test.ts for the command).
//
// The tools run through the real server against a small in-memory database that filters as PostgREST does. Row security is
// proved in Postgres (supabase/tests/re17-caught-up.sql); where a test here leans on it, the fake leaves the row out as
// row security would, and the test says so.
// =============================================================================

import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@^1.0.0";
import { createMcpHandler } from "@modelcontextprotocol/server";

import { ERR_COLLECTION_FILTERS, ERR_COLLECTION_NOT_READ, ERR_COLLECTION_REF, ERR_SAVED_NOT_READ, ERR_SEARCH_NOTHING, readCollectionRef, wordsOf } from "./collections.ts";
import { ERR_FEED_CURSOR, ERR_FEED_SINCE, firstLine, sortable } from "./feed.ts";
import { FORMAT_PROMPTS } from "./format.ts";
import { ERR_READ_OFF } from "./hub.ts";
import type { CallerClient, CallerIdentity } from "./index.ts";
import { buildServer } from "./index.ts";
import { errSwitchesOff } from "./switches.ts";

const id = (n: number | string) => `17000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ME = id("a");
const AMARA = id("b");
const TOM = id("c");
const STRANGER = id("d");
const NAMES: Record<string, string> = { [ME]: "sam", [AMARA]: "amara", [TOM]: "tom", [STRANGER]: "kit" };
const CALLER: CallerIdentity = { id: ME, email: "sam@example.com", scopes: ["drafts:write", "sources:read"] };
const NOW = "2026-12-21T12:00:00Z";
const IHT = id(101);
const LETTERS = id(102);
const GONE = id(103);

type Row = Record<string, unknown>;
interface World { tables: Record<string, Row[]>; feed: Row[]; served: Set<string>; making: string[]; switches: Row; kinds: string[] }

const build = (one: string, creator: string, title: string, slug: string, more: Row = {}): Row =>
  ({ id: one, creator_id: creator, title, slug, outcome: null, status: "published", is_hidden: false, facets: ["reuse-terms:reuse-terms-stated"], published_at: "2026-12-01T10:00:00Z", ...more });

function world(over: Partial<World> = {}): World {
  return {
    tables: {
      profiles: Object.entries(NAMES).map(([key, username]) => ({ id: key, username })),
      follows: [{ follower_id: ME, following_id: AMARA }, { follower_id: ME, following_id: TOM }],
      feed_marks: [], source_reads: [], source_groups: [], collections: [], collection_items: [], saved_items: [], build_nodes: [], build_updates: [],
      builds: [build(IHT, AMARA, "Inheritance tax desk calculator", "iht-desk"), build(LETTERS, TOM, "Client letters", "client-letters")],
    },
    feed: [], served: new Set([IHT, LETTERS]), making: [], switches: { sources_write: true, drafts_write: true, sources_read: true, proposals_write: true },
    kinds: ["list_my_work", "get_feed", "collection", "list_notifications"], ...over,
  };
}

function database(w: World) {
  const writes: string[] = [];
  const reads: string[] = [];
  const rpcs: Array<{ fn: string; args: Row }> = [];
  const client = {
    from(table: string) {
      reads.push(table);
      let rows = w.tables[table];
      const chain: Record<string, unknown> = {};
      const on = (name: string, run: (...a: never[]) => void) => (chain[name] = (...a: never[]) => { run(...a); return chain; });
      on("select", () => {});
      on("eq", (key: string, value: unknown) => { rows = rows?.filter((r) => r[key] === value); });
      on("in", (key: string, values: unknown[]) => { rows = rows?.filter((r) => values.includes(r[key])); });
      on("is", (key: string, value: unknown) => { rows = rows?.filter((r) => (r[key] ?? null) === value); });
      on("lt", (key: string, value: string) => { rows = rows?.filter((r) => sortable(String(r[key]))! < sortable(value)!); });
      on("order", (key: string, o?: { ascending?: boolean }) => { rows = rows && [...rows].sort((a, b) => (String(a[key]) < String(b[key]) ? -1 : 1) * (o?.ascending === false ? -1 : 1)); });
      on("limit", (n: number) => { rows = rows?.slice(0, n); });
      on("range", (a: number, b: number) => { rows = rows?.slice(a, b + 1); });
      on("overrideTypes", () => {});
      for (const op of ["insert", "update", "delete", "upsert"]) chain[op] = () => { writes.push(`${op} ${table}`); return chain; };
      chain.then = (go: (v: unknown) => unknown) => Promise.resolve(rows ? { data: rows, error: null, count: rows.length } : { data: null, error: { code: "PGRST205" }, count: null }).then(go);
      return chain;
    },
    storage: { from: () => { throw new Error("nothing here touches storage"); } },
    rpc(fn: string, args: Row) {
      const answer = (data: unknown, error: unknown = null) => Promise.resolve({ data, error });
      if (fn === "connector_switches") return answer(w.switches);
      rpcs.push({ fn, args });
      if (fn === "log_source_read") return w.kinds.includes(args._kind as string) ? answer({ id: "r" }) : answer(null, { code: "BGARG" });
      if (fn === "build_is_served") return answer(w.served.has(args._build_id as string));
      if (fn === "list_makings") return answer({ items: w.making.map((one) => ({ id: "m", build_id: one, state: "making" })), hidden: 0 });
      if (fn === "get_build_feed") return answer([...w.feed].filter((r) => sortable(r.item_at as string)! < sortable(args.before as string)!).sort((a, b) => (sortable(a.item_at as string)! < sortable(b.item_at as string)! ? 1 : -1)).slice(0, args.page_size as number));
      if (fn === "followed_changes") {
        const followed = w.tables.follows.map((f) => f.following_id);
        return answer(w.tables.build_updates.flatMap((u) => {
          const b = w.tables.builds.find((one) => one.id === u.build_id);
          return b && followed.includes(b.creator_id) && sortable(u.created_at as string)! < sortable(args._before as string)! ? [{ ...u, title: b.title, slug: b.slug, username: NAMES[b.creator_id as string] }] : [];
        }));
      }
      return answer(null, { code: "PGRST202" });
    },
  };
  return { client: client as unknown as CallerClient, writes, reads, rpcs };
}

async function call(w: World, name: string, args: Row = {}, caller = CALLER) {
  const db = database(w);
  const handler = createMcpHandler(() => buildServer(db.client, caller, () => Date.parse(NOW)));
  const res = await handler.fetch(new Request("https://zybdotagjwektucfdkri.supabase.co/functions/v1/mcp", {
    method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
  }));
  const raw = await res.text();
  const json = raw.startsWith("event:") || raw.includes("\ndata: ") ? JSON.parse(raw.split("\n").filter((l) => l.startsWith("data: ")).pop()!.slice(6)) : JSON.parse(raw);
  const result = json.result as { isError?: boolean; content: Array<{ text: string }>; structuredContent: Row };
  return { ...db, error: result?.isError === true, out: result?.structuredContent as Record<string, never>, text: result?.content?.map((c) => c.text).join("\n") ?? JSON.stringify(json) };
}

const post = (n: number, author: string, at: string, body = `Post ${n}`): Row => ({ item_kind: "post", item_at: at, post_id: id(500 + n), post_author_id: author, post_author_username: NAMES[author], post_body: body });
const logged = (rpcs: Array<{ fn: string; args: Row }>) => rpcs.filter((c) => c.fn === "log_source_read").map((c) => c.args._kind);
type Items = Array<Record<string, never>>;

// -----------------------------------------------------------------------------
// What's new
// -----------------------------------------------------------------------------

Deno.test("RE-17: what's new, as the picture has it: who, what, when, its address, its first line, and whether they are making it", async () => {
  const w = world({
    making: [IHT],
    feed: [
      post(1, TOM, "2026-12-20T09:00:00Z", "A way to test 40 estates at once\n\nLong explanation."),
      { item_kind: "reply_group", item_at: "2026-12-19T09:00:00Z", post_id: id(600), post_author_id: STRANGER, post_author_username: "kit", post_body: "How do you treat gifts?", reply_id: id(601), reply_author_id: AMARA, reply_author_username: "amara", reply_body: "Seven years, tapering." },
      { item_kind: "rebuild", item_at: "2026-12-18T09:00:00Z", build_id: LETTERS, slug: "client-letters", title: "Client letters", creator_id: TOM, creator_username: "tom", rebuild_note: "For trusts", source_title_at_fork: "Letters", source_handle_at_fork: "kit" },
      { item_kind: "repost", item_at: "2026-12-17T09:00:00Z", build_id: IHT, slug: "iht-desk", title: "Inheritance tax desk calculator", creator_username: "amara", repost_target_kind: "build", repost_target_key: `build:${IHT}`, reposters: [{ id: TOM, username: "tom" }] },
    ],
  });
  w.tables.build_updates.push({ id: id(700), build_id: IHT, note: "Added the 2027/28 bands", created_at: "2026-12-21T09:00:00Z" });
  const r = await call(w, "openbuilds_get_feed");
  assert(!r.error, r.text);
  const items = r.out.items as Items;
  assertEquals(items.map((i) => [i.kind, i.who]), [["change", "amara"], ["post", "tom"], ["answer", "amara"], ["version", "tom"], ["repost", "tom"]] as never);
  assertEquals(items[0].first_line, "Added the 2027/28 bands" as never);
  assertEquals(items[0].about_a_build_they_are_making, true as never);
  assertEquals(items[1].first_line, "A way to test 40 estates at once" as never);
  assertStringIncludes(r.text, '@amara changed "Inheritance tax desk calculator"');
  assertStringIncludes(r.text, "They're making this build.");
  assertStringIncludes(r.text, '@tom reposted "Inheritance tax desk calculator" by @amara');
  assertStringIncludes(r.text, 'a version of "Letters" by @kit');
  for (const item of items) assert(String(item.link).startsWith("https://"), "every item keeps its address");
  assertStringIncludes(r.text, "Don't send their project, or a summary of it, to find out.");
});

Deno.test("RE-17: a new person who follows nobody is told so, and nothing is read for them", async () => {
  const w = world({ feed: [post(1, STRANGER, "2026-12-20T09:00:00Z")] });
  w.tables.follows = [];
  const r = await call(w, "openbuilds_get_feed");
  assertEquals([r.out.items, r.out.follows, r.out.has_more], [[], 0, false] as never);
  assertStringIncludes(r.text, "They don't follow anyone yet");
  assert(!r.rpcs.some((c) => c.fn === "get_build_feed"));
});

Deno.test("RE-17: two posts in one second are both given, once each, whatever the page's size", async () => {
  const feed = [
    post(1, AMARA, "2026-12-20T09:00:01.000001+00:00"), post(2, TOM, "2026-12-20T09:00:00.5+00:00"), post(3, AMARA, "2026-12-20T09:00:00.5+00:00"),
    post(4, TOM, "2026-12-20T09:00:00.500001+00:00"), post(5, AMARA, "2026-12-20T09:00:00.5+00:00"), post(6, TOM, "2026-12-19T09:00:00Z"),
  ];
  for (const limit of [1, 2, 3, 4, 20]) {
    const seen: string[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < 10; page++) {
      const r = await call(world({ feed }), "openbuilds_get_feed", { limit, ...(cursor ? { cursor } : {}) });
      assert(!r.error, r.text);
      seen.push(...(r.out.items as Items).map((i) => String(i.first_line)));
      cursor = r.out.next_cursor as string | undefined;
      if (!cursor) break;
    }
    assertEquals(seen.length, 6, `pages of ${limit}: ${seen}`);
    assertEquals(new Set(seen).size, 6, `pages of ${limit}: ${seen}`);
    assertEquals([seen[0], seen[1], seen[5]], ["Post 1", "Post 4", "Post 6"]);
  }
});

Deno.test("RE-17: a moment with sixty posts in it, and a hundred by strangers, neither loses one nor asks for ever", async () => {
  const feed = [
    ...Array.from({ length: 60 }, (_, i) => post(i, STRANGER, `2026-12-20T10:${String(i).padStart(2, "0")}:00Z`)),
    ...Array.from({ length: 70 }, (_, i) => post(100 + i, AMARA, `2026-12-20T09:${String(i % 60).padStart(2, "0")}:0${Math.floor(i / 60)}Z`)),
  ];
  const seen = new Set<string>();
  let cursor: string | undefined;
  for (let page = 0; page < 20; page++) {
    const r = await call(world({ feed }), "openbuilds_get_feed", { limit: 20, ...(cursor ? { cursor } : {}) });
    for (const i of r.out.items as Items) seen.add(String(i.first_line));
    cursor = r.out.next_cursor as string | undefined;
    if (!cursor) break;
  }
  assertEquals(seen.size, 70);
  assertEquals(cursor ?? null, null);
});

Deno.test("RE-17: it starts where they last caught up, or at since; a time to come and another list's cursor are refused", async () => {
  const w = world({ feed: [post(1, AMARA, "2026-12-20T09:00:00Z"), post(2, AMARA, "2026-12-14T09:00:00Z"), post(3, AMARA, "2026-12-01T09:00:00Z")] });
  w.tables.feed_marks = [{ user_id: ME, caught_up_at: "2026-12-14T09:00:00Z" }];
  const r = await call(w, "openbuilds_get_feed");
  assertEquals((r.out.items as Items).map((i) => i.first_line), ["Post 1"] as never, "what was there when they caught up isn't new");
  assertEquals(r.out.since, "2026-12-14T09:00:00Z" as never);
  assertEquals(((await call(w, "openbuilds_get_feed", { since: "2026-12-10T00:00:00Z" })).out.items as Items).length, 2);
  assertEquals((await call(w, "openbuilds_get_feed", { since: "2027-01-01T00:00:00Z" })).text, ERR_FEED_SINCE);
  assertEquals((await call(w, "openbuilds_get_feed", { cursor: "2026-12-20T09:00:00.000000~post:1~00000000" })).text, ERR_FEED_CURSOR);
  // Before the migration there is no mark, and it still answers.
  delete (w.tables as Record<string, unknown>).feed_marks;
  w.kinds = ["list_my_work"];
  const before = await call(w, "openbuilds_get_feed");
  assertEquals((before.out.items as Items).length, 3);
  assertEquals(logged(before.rpcs), ["get_feed", "list_my_work"]);
});

Deno.test("RE-17: someone unfollowed, a stranger in a space of theirs, their own post and a build that is hidden are left out", async () => {
  // Someone blocked is left out by get_build_feed and by followed_changes, proved in Postgres.
  const w = world({
    served: new Set([IHT]),
    feed: [
      post(1, STRANGER, "2026-12-20T09:00:00Z"), post(2, ME, "2026-12-20T08:00:00Z"), post(3, TOM, "2026-12-20T07:00:00Z"),
      { item_kind: "build", item_at: "2026-12-20T06:00:00Z", build_id: LETTERS, slug: "client-letters", title: "Client letters", creator_id: AMARA, creator_username: "amara" },
    ],
  });
  w.tables.follows = [{ follower_id: ME, following_id: AMARA }];
  const r = await call(w, "openbuilds_get_feed");
  assertEquals(r.out.items, [] as never);
  assert(!r.text.includes("Client letters"));
});

Deno.test("RE-17: reading marks nothing seen, writes nothing and is logged once; without Read your Sources it says how to turn it on", async () => {
  const w = world({ feed: [post(1, AMARA, "2026-12-20T09:00:00Z")] });
  const r = await call(w, "openbuilds_get_feed");
  assertEquals(r.writes, []);
  assertEquals(logged(r.rpcs), ["get_feed"]);
  assert(!r.rpcs.some((c) => /mark/.test(c.fn)));
  assertStringIncludes(r.text, "Nothing was marked as seen.");
  w.switches.sources_read = false;
  const off = await call(w, "openbuilds_get_feed");
  assertEquals(off.text, ERR_READ_OFF);
  assertEquals(off.rpcs, []);
});

Deno.test("RE-17: What's new for me keeps what's new and who is waiting apart, and says a guess is one", () => {
  const prompt = FORMAT_PROMPTS.find((p) => p.name === "catch_up")!;
  assertEquals(prompt.title, "What's new for me");
  for (const words of ["openbuilds_get_feed", "openbuilds_list_notifications", "under its own heading", "Maybe useful: hers is for trusts"]) assertStringIncludes(prompt.text, words);
  assertEquals(firstLine(`\n\n${"word ".repeat(100)}`).length <= 241, true);
});

// -----------------------------------------------------------------------------
// Collections
// -----------------------------------------------------------------------------

const MINE = id(200);
const THEIRS = id(201);
const PRIVATE = id(202);
const LETTER = id(301);
const TABLE_ = id(302);
const TWIN = id(303);
const NODE = id(401);

function library(): World {
  const w = world();
  const step = (title: string, text: string, maker: string, buildId: string, more: Row = {}) => ({ type: "prompt", title, note: null, payload: { text }, source: { buildId, buildTitle: buildId === IHT ? "Inheritance tax desk calculator" : "Client letters", makerId: maker }, ...more });
  w.tables.collections = [
    { id: MINE, owner_id: ME, title: "Letters", is_public: false, is_default: false, updated_at: "2026-12-20T09:00:00Z", collection_items: [{ count: 4 }] },
    { id: THEIRS, owner_id: STRANGER, title: "Tax things", is_public: true, is_default: false, updated_at: "2026-12-20T09:00:00Z" },
    { id: PRIVATE, owner_id: STRANGER, title: "Not yours", is_public: false, is_default: false, updated_at: "2026-12-20T09:00:00Z" },
  ];
  w.tables.saved_items = [
    { id: LETTER, user_id: ME, kind: "step", build_id: LETTERS, ref: NODE, source_version: "2026-12-10T09:00:00+00:00", note: "The one Mrs Ellis liked", snapshot: step("Plain English letter", "Write a letter to {client} in plain English.", TOM, LETTERS) },
    { id: TABLE_, user_id: ME, kind: "part", build_id: IHT, ref: id(402), source_version: null, note: null, snapshot: step("Figures table", "", AMARA, IHT, { type: "part", payload: {}, children: [{ id: id(403), type: "prompt", title: "The table", note: null, payload: { text: "Set the figures out in a table." }, children: [] }, { id: id(404), type: "code", title: "Rounding", note: null, payload: { code: "Math.round(x)" }, children: [] }] }) },
    { id: TWIN, user_id: ME, kind: "step", build_id: IHT, ref: id(405), source_version: null, note: null, snapshot: step("Plain English letter", "A letter about the taper.", AMARA, IHT) },
    { id: id(309), user_id: STRANGER, kind: "step", build_id: IHT, ref: id(405), source_version: null, note: "private words", snapshot: step("Someone else's copy", "secret", AMARA, IHT) },
  ];
  w.tables.collection_items = [
    { collection_id: MINE, item_kind: "saved", build_id: null, saved_item_id: LETTER, position: 0 }, { collection_id: MINE, item_kind: "saved", build_id: null, saved_item_id: TABLE_, position: 1 },
    { collection_id: MINE, item_kind: "saved", build_id: null, saved_item_id: TWIN, position: 2 }, { collection_id: MINE, item_kind: "build", build_id: GONE, saved_item_id: null, position: 3 },
    { collection_id: THEIRS, item_kind: "build", build_id: IHT, saved_item_id: null, position: 0 }, { collection_id: THEIRS, item_kind: "saved", build_id: null, saved_item_id: id(309), position: 1 },
    { collection_id: PRIVATE, item_kind: "build", build_id: IHT, saved_item_id: null, position: 0 },
  ];
  const node = (one: string, buildId: string, at: string): Row => ({ id: one, build_id: buildId, parent_id: null, type: "prompt", updated_at: at, session: null, import_session: null });
  w.tables.build_nodes = [node(NODE, LETTERS, "2026-12-10T09:00:00+00:00"), node(id(402), IHT, "2026-12-10T09:00:00+00:00"), node(id(405), IHT, "2026-12-10T09:00:00+00:00")];
  return w;
}

Deno.test("RE-17: list_my_work lists their collections: title, count, public or not", async () => {
  const r = await call(library(), "openbuilds_list_my_work");
  assertEquals((r.out.collections as { items: Items }).items, [{ id: MINE, title: "Letters", item_count: 4, public: false, last_changed: "2026-12-20T09:00:00Z" }] as never);
  assertStringIncludes(r.text, "**Letters**");
  assertStringIncludes(r.text, "private");
});

Deno.test("RE-17: a collection is listed with no words, in its own order, and two with one name are told apart by build and builder", async () => {
  const r = await call(library(), "openbuilds_search", { collection: MINE });
  assert(!r.error, r.text);
  const items = r.out.items as Items;
  assertEquals(items.map((i) => i.piece_id), [`saved:${LETTER}`, `saved:${TABLE_}`, `saved:${TWIN}`, null] as never);
  const twins = items.filter((i) => i.title === ("Plain English letter" as never));
  assertEquals(twins.map((i) => [i.build_title, i.creator_handle]), [["Client letters", "tom"], ["Inheritance tax desk calculator", "amara"]] as never);
  assertStringIncludes(r.text, 'in "Client letters" · @tom');
  assertEquals((items[0].in_collection as Row).note, "The one Mrs Ellis liked");
  assertEquals((items[3].in_collection as Row).state, "removed");
  assertStringIncludes(r.text, "This build has been removed");
  assertEquals(logged(r.rpcs), ["collection"]);
  assertEquals(r.writes, []);
});

Deno.test("RE-17: with words it looks only inside, closest first, and pages; with neither it says what to pass", async () => {
  const w = library();
  const r = await call(w, "openbuilds_search", { collection: MINE, query: "letters to a client" });
  assertEquals((r.out.items as Items).map((i) => i.piece_id), [`saved:${LETTER}`, `saved:${TWIN}`] as never);
  assert(!r.rpcs.some((c) => c.fn === "published_search"), "nothing outside it is searched");
  const quoted = await call(w, "openbuilds_search", { collection: MINE, query: '"in a table"' });
  assertEquals((quoted.out.items as Items).map((i) => i.title), ["Figures table"] as never);
  assertEquals((await call(w, "openbuilds_search", { collection: MINE, query: "spaceship" })).out.total_count, 0 as never);
  const first = await call(w, "openbuilds_search", { collection: MINE, limit: 3 });
  assertEquals([first.out.has_more, first.out.total_count], [true, 4] as never);
  const second = await call(w, "openbuilds_search", { collection: MINE, limit: 3, cursor: first.out.next_cursor });
  assertEquals((second.out.items as Items).map((i) => i.build_id), [GONE] as never);
  assertEquals((await call(w, "openbuilds_search", {})).text, ERR_SEARCH_NOTHING);
  assertEquals((await call(w, "openbuilds_search", { collection: MINE, filters: { language: ["en"] } })).text, ERR_COLLECTION_FILTERS);
  assertEquals(wordsOf('the "in plain English" E2BIG letters').map((x) => x.kind), ["quoted", "code", "word"]);
});

Deno.test("RE-17: a private collection by address is refused as one that isn't there, even when row security shows it to an administrator", async () => {
  const address = `https://openbuilds.ai/library/kit/collections/${PRIVATE}`;
  const r = await call(library(), "openbuilds_search", { collection: address });
  assertEquals(r.text, ERR_COLLECTION_NOT_READ);
  assert(!r.reads.includes("collection_items"));
  assertEquals((await call(library(), "openbuilds_search", { collection: id(999) })).text, ERR_COLLECTION_NOT_READ);
  for (const bad of ["Letters", "https://elsewhere.example/library/collections/" + MINE, "https://openbuilds.ai/b2/iht-desk"]) assertEquals((await call(library(), "openbuilds_search", { collection: bad })).text, ERR_COLLECTION_REF, bad);
  assertEquals(readCollectionRef(`/library?kind=builds&collection=${MINE}`), MINE);
});

Deno.test("RE-17: someone else's public collection gives its builds and counts the copies, which are theirs alone, with no switch needed", async () => {
  const w = library();
  w.switches = { sources_write: false, drafts_write: false, sources_read: false, proposals_write: false };
  const r = await call(w, "openbuilds_search", { collection: `https://openbuilds.ai/library/kit/collections/${THEIRS}` });
  assertEquals((r.out.items as Items).map((i) => i.build_id), [IHT] as never);
  assertEquals((r.out.collection as Row).not_readable, 1);
  assert(!r.text.includes("private words") && !r.reads.includes("saved_items"));
  assertEquals(logged(r.rpcs), [], "public work is read without a line in the log");
  assertEquals((await call(w, "openbuilds_search", { collection: MINE })).text, errSwitchesOff(["drafts:write", "sources:read"]), "their own needs one");
  assertEquals((await call(w, "openbuilds_get_piece", { piece: `saved:${LETTER}` })).text, errSwitchesOff(["drafts:write", "sources:read"]));
});

Deno.test("RE-17: a saved step comes back as saved; edited since, it says so; removed since, it can still be read", async () => {
  const w = library();
  const piece = `saved:${LETTER}`;
  const same = await call(w, "openbuilds_get_piece", { piece });
  assertEquals((same.out.content as { data: Row }).data.text, "Write a letter to {client} in plain English.");
  assertEquals((same.out.saved_copy as Row).state, "same");
  assertEquals((same.out.attribution as Row).creator_handle, "tom");
  assertStringIncludes(same.text, '"Client letters" by @tom');

  w.tables.build_nodes[0].updated_at = "2026-12-19T09:00:00+00:00";
  const edited = await call(w, "openbuilds_get_piece", { piece });
  assertStringIncludes(edited.text, "Changed since you saved it.");
  assertEquals((edited.out.content as Row).content_sha256, (same.out.content as Row).content_sha256, "the copy is the copy");

  w.tables.build_nodes = w.tables.build_nodes.slice(1);
  const removed = await call(w, "openbuilds_get_piece", { piece });
  assertEquals((removed.out.saved_copy as Row).state, "removed");
  assertStringIncludes(removed.text, "Its builder has removed it since");
  assertEquals((removed.out.content as { data: Row }).data.text, "Write a letter to {client} in plain English.");
  assertStringIncludes((await call(w, "openbuilds_search", { collection: MINE })).text, "Removed by its builder since");
});

Deno.test("RE-17: a saved part is everything in it, in order; nobody else's copy is read", async () => {
  const r = await call(library(), "openbuilds_get_piece", { piece: `saved:${TABLE_}` });
  assertEquals((r.out.content as { data: Row }).data.text, "## 1. The table (prompt)\n\nSet the figures out in a table.\n\n## 2. Rounding (code)\n\nMath.round(x)");
  const inside = await call(library(), "openbuilds_get_piece", { piece: `saved:${TABLE_}`, view: "children" });
  assertEquals((inside.out.children as Items).map((c) => c.title), ["The table", "Rounding"] as never);
  assertEquals((await call(library(), "openbuilds_get_piece", { piece: `saved:${id(309)}` })).text, ERR_SAVED_NOT_READ);
});

Deno.test("RE-17: two of its pieces exported: both keep their credit, and the manifest leads back to the piece", async () => {
  const r = await call(library(), "openbuilds_export_reuse", { selection: [`saved:${LETTER}`, `saved:${TABLE_}`], variable_values: { client: "Mrs Ellis" } });
  assert(!r.error, r.text);
  const pieces = r.out.pieces as Items;
  assertEquals(pieces.map((p) => p.credit_line), ['"Client letters" by @tom on OpenBuilds.ai, ' + `https://openbuilds.ai/b2/client-letters#node-${NODE}`, `"Inheritance tax desk calculator" by @amara on OpenBuilds.ai, https://openbuilds.ai/b2/iht-desk#node-${id(402)}`] as never);
  assertEquals((pieces[0].rendered as Row).text, "Write a letter to Mrs Ellis in plain English.");
  assertEquals((r.out.manifest as { selection: string[] }).selection, [NODE, id(402)]);
  assertEquals(logged(r.rpcs), ["collection"]);
});
