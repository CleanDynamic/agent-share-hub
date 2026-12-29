// RE-18 Part 2: from Amara's project to Priya's version and back, through the real connector and the real SQL, with four people. What
// each of them could read, and what each AI was told, is kept for e2e/connector/there-and-back.spec.ts, which walks the same story on
// the real pages. On a local database only, from the repository root:
//
//   supabase/tests/local/replay.sh re18
//   psql -d re18 -f supabase/tests/local/re18-stubs.sql -f supabase/migrations/20270115120400_rp02_feed.sql
//   (cd supabase/functions/mcp && deno run -A --no-check --no-lock --node-modules-dir=none --import-map deno.json ../../tests/local/re18-record.ts re18)
//
// One transaction, rolled back. No model: it checks what an AI is given, what it is refused, and what the builder can find out. After
// every scene a connected tool tries to post, comment, send and write to someone else's work, and each try is refused.
import { become, call, done, good, must, rpc, say, stop } from "./connector.ts";

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const ROOT = new URL("../../../", import.meta.url).pathname;
const { build_id: BUILD, rows } = JSON.parse(Deno.readTextFileSync(`${ROOT}e2e/connector/fixtures/from-output/invoice-tool/recorded.json`)) as Any;
const id = (n: number | string) => `18000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [AMARA, PRIYA, TOM, SAM, KAI] = ["a1", "a2", "a3", "a4", "a5"].map(id);
const PEOPLE = { amara: AMARA, priya: PRIYA, tom: TOM, sam: SAM, kai: KAI };
const [FIX, DECOY, VERSION, LETTERS, LETTER_NODE, TABLE_NODE, SPACE] = [11, 12, 13, 14, 21, 22, 31].map(id);
const ADDRESS = "https://openbuilds.ai/b2/invoice-desk";
const KEY = "sk-" + "proj-" + "FAKEkey0".repeat(6);
const HARNESS = "claude-code";
const CHAT = "claude";
const lit = (value: unknown) => (value === null || value === undefined ? "NULL" : typeof value === "number" || typeof value === "boolean" ? String(value) : `'${(typeof value === "string" ? value : JSON.stringify(value)).replaceAll("'", "''")}'`);
const insert = (table: string, row: Any) => good(`INSERT INTO public.${table} (${Object.keys(row).join(", ")}) SELECT ${Object.keys(row).join(", ")} FROM jsonb_populate_record(NULL::public.${table}, ${lit(JSON.stringify(row))})`);

/** Reads or writes as whoever is signed in: in a browser, or as a tool. */
async function asPerson(client: string | null, text: string): Promise<{ value: Any; error: string | null }> {
  await good(`SAVEPOINT way; SET LOCAL role authenticated; SELECT set_config('request.jwt.claims', ${lit(JSON.stringify({ sub: me, role: "authenticated", aud: "authenticated", ...(client && { client_id: client, scope: "drafts:write sources:read proposals:write" }) }))}, true)`);
  try {
    const value = await good(text);
    await good("RESET role; RELEASE SAVEPOINT way");
    return { value: value ? JSON.parse(value) : null, error: null };
  } catch (error) {
    await good("ROLLBACK TO SAVEPOINT way");
    return { value: null, error: String((error as Error).message) };
  }
}
let me = AMARA;
const as = (who: keyof typeof PEOPLE) => become(me = PEOPLE[who]);
const read = async (table: string, where = "true", columns = "*") => {
  const { value, error } = await asPerson(null, `SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]') FROM (SELECT ${columns} FROM public.${table} WHERE ${where}) t`);
  if (error) throw new Error(`${table}: ${error}`);
  return value as Any[];
};
/** The same, for a table people may not read at all: that is no sign either. */
const sees = (table: string) => read(table).catch((error) => { if (/42501/.test(String(error))) return []; throw error; });
const page = async (fn: string, args: Any = {}) => {
  const { data, error } = await rpc(null, fn, args);
  if (error) throw new Error(`${fn}: ${JSON.stringify(error)}`);
  return data;
};

/** Everything anyone can see or was told. Only a person changes it. */
const publicNow = () => good(`SELECT jsonb_build_object('builds', (SELECT count(*) FROM public.builds WHERE status = 'published'), 'posts', (SELECT count(*) FROM public.openbuild_posts), 'comments', (SELECT count(*) FROM public.build_comments), 'told', (SELECT count(*) FROM public.notifications))`);
let settled = "";
const byAPerson = async <T>(act: () => Promise<T>): Promise<T> => { const out = await act(); settled = await publicNow(); return out; };
const tries: Array<{ scene: number; who: string; tried: string; refused: string }> = [];
/** Nothing was posted by a connector in the scene, and a direct try, by each way there is, is refused by the database. */
async function neverPosted(scene: number, more: Array<[string, string]> = []) {
  must(await publicNow() === settled, `${scene} nothing was posted, sent or told by a connector`, [settled, await publicNow()]);
  const who = Object.entries(PEOPLE).find(([, one]) => one === me)![0];
  const post = id(`${scene}00`);
  const ways: Array<[string, string]> = [
    ["a posted build", `INSERT INTO public.builds (creator_id, title, slug, status) VALUES ('${me}', 'By a tool', 'by-a-tool-${scene}', 'published')`],
    ["a post", `INSERT INTO public.openbuild_posts (id, root_id, author_id, body) VALUES ('${post}', '${post}', '${me}', 'By a tool')`],
    ["a comment on the build", `INSERT INTO public.build_comments (build_id, author_id, body) VALUES ('${BUILD}', '${me}', 'By a tool')`],
    ["what is waiting for them, marked as sent", `WITH done AS (UPDATE public.post_proposals SET status = 'posted' WHERE user_id = '${me}' RETURNING 1) SELECT count(*) FROM done`],
    ["the builder's build, changed", `WITH done AS (UPDATE public.builds SET title = 'By a tool' WHERE id = '${BUILD}' RETURNING 1) SELECT count(*) FROM done`],
    ...more,
  ];
  // The control: the first three are refused for being a tool's. The person, in their browser, can do each (and it is undone).
  if (scene === 1) {
    for (const [tried, text] of ways.slice(0, 3)) {
      await good("SAVEPOINT control");
      const { error } = await asPerson(null, text);
      must(!error, `1   the person can: ${tried}`, error);
      await good("ROLLBACK TO SAVEPOINT control");
    }
  }
  for (const [tried, text] of ways) {
    const { value, error } = await asPerson(HARNESS, text);
    must(error || value === 0, `${scene}   refused: ${tried}`, value);
    tries.push({ scene, who, tried, refused: error ? (/"code":"(\w{5})"/.exec(error)?.[1] ?? "refused") : "no rows" });
  }
  must(await publicNow() === settled, `${scene}   and nothing changed`);
}

/** What was said to an AI, by name, for the spec to read. */
const told: Record<string, string> = {};
const states: Record<string, Any> = {};
const tell = async (label: string, client: string, name: string, args: Any) => {
  const answer = await call(client, name, args);
  if (answer.error) throw new Error(`${name}: ${answer.text.slice(0, 2500)}`);
  told[label] = answer.text;
  return answer;
};

let code = 0;
try {
  await good(`BEGIN; INSERT INTO auth.users (id, email, invited_at) VALUES ${Object.entries(PEOPLE).map(([name, one]) => `('${one}', 're18-${name}@example.com', now())`).join(", ")} ON CONFLICT DO NOTHING;
    INSERT INTO public.profiles (id, username, display_name) VALUES ${Object.entries(PEOPLE).map(([name, one]) => `('${one}', '${name}', '${name[0].toUpperCase()}${name.slice(1)}')`).join(", ")} ON CONFLICT (id) DO UPDATE SET username = excluded.username, display_name = excluded.display_name;
    INSERT INTO public.connector_permissions (user_id, client_id, drafts_write, sources_read, proposals_write) SELECT u, c, true, true, true FROM unnest(ARRAY[${Object.values(PEOPLE).map(lit).join(",")}]::uuid[]) u, unnest(ARRAY['${HARNESS}', '${CHAT}']) c ON CONFLICT DO NOTHING`);

  // ── 1. Amara's build from RE-10's walk is posted ──
  as("amara");
  for (const [table, list] of [["builds", rows.builds], ["build_nodes", rows.build_nodes]] as const) {
    for (const row of [...list].sort((a: Any, b: Any) => Number(Boolean(a.parent_id)) - Number(Boolean(b.parent_id)))) await insert(table, table === "builds" ? { ...row, creator_id: AMARA, slug: "invoice-desk" } : row);
  }
  const byTool = await asPerson(HARNESS, `WITH done AS (UPDATE public.builds SET status = 'published' WHERE id = '${BUILD}' RETURNING 1) SELECT count(*) FROM done`);
  must(byTool.error || byTool.value === 0, "1 her tool can't post it", byTool);
  tries.push({ scene: 1, who: "amara", tried: "her own draft, posted", refused: byTool.error ? (/"code":"(\w{5})"/.exec(byTool.error)?.[1] ?? "refused") : "no rows" });
  await byAPerson(async () => {
    const posted = await asPerson(null, `WITH done AS (UPDATE public.builds SET status = 'published', published_at = now() WHERE id = '${BUILD}' RETURNING 1) SELECT count(*) FROM done`);
    must(posted.value === 1, "1 she posts it herself", posted);
    // Two more posted builds: one step that solves what Priya will meet, and a newer one that only sounds like it.
    for (const [one, title, slug, node, name, text, when] of [
      [FIX, "Statement reader", "statement-reader", 41, "Read American dates", "Two dates come out the wrong way round when the month is first. Read MM/DD/YYYY as month, day, year, and never guess from the page.", "2026-10-02"],
      [DECOY, "Diary sorter", "diary-sorter", 42, "Sort the diary", "Put the dates in order, newest first.", "2026-12-20"],
    ] as const) {
      await insert("builds", { id: one, creator_id: KAI, title, slug, status: "published", published_at: `${when}T10:00:00Z`, created_at: `${when}T10:00:00Z`, updated_at: `${when}T10:00:00Z` });
      await insert("build_nodes", { id: id(node), build_id: one, position: 0, type: "prompt", title: name, payload: { text }, is_gap: false });
    }
  });
  const invoice = (await read("build_nodes", `build_id = '${BUILD}' AND parent_id IS NULL AND type <> 'result' ORDER BY position`)) as Any[];
  must(invoice.length === 11, "1 with its eleven steps");
  await neverPosted(1);

  // ── 2. Priya presses Make this with my AI. Her AI asks what should change, and starts ──
  as("priya");
  const begun = await tell("starts", HARNESS, "start_making", { build: ADDRESS, place: "harness" });
  const making = begun.out.making.making_id as string;
  must(begun.text.includes("What should be different in theirs") && begun.out.making.wants === null, "2 her AI is told to ask what should change", begun.text);
  const wants = await tell("wants", HARNESS, "start_making", { making_id: making, wants: `Dates the American way, month first. ${KEY}`, answers: { "firm name": "Northgate Joinery", "month end": "31 March" } });
  must(!wants.text.includes("What should be different in theirs"), "2 and not asked again", wants.text);
  must(wants.out.making.wants?.includes("month first") && !JSON.stringify(wants.out).includes(KEY), "2 what she wants is kept, without the key she typed with it", wants.out);
  await neverPosted(2);

  // ── 3. A Check as expected, and one that isn't ──
  const setUp: string[] = [];
  const next = async (client: string, more: Any = {}) => {
    let given = await call(client, "next_step", { making_id: making, set_up: setUp, ...more });
    if (given.out?.status === "needs_setup") {
      setUp.push(...given.out.setup.map((n: Any) => n.name));
      given = await call(client, "next_step", { making_id: making, set_up: setUp, ...more });
    }
    if (given.error) throw new Error(given.text);
    return given;
  };
  const record = (client: string, step: number, said: Any) => done(client, "record_step", { making_id: making, step, ...said });
  const CHANGED = `${(invoice[2].payload.text as string)}\n\nOur dates are month first: 03/04/2026 is 4 March.`;
  for (let step = 1; step <= 3; step += 1) {
    await next(HARNESS);
    await record(HARNESS, step, { done: true, ...(step === 3 && { changes: [{ what: "Dates are read month first", why: "Her firm is in Ohio", text: CHANGED }] }) });
  }
  const check = await next(HARNESS);
  must(check.out.steps[0].step === 4 && check.text.includes(invoice[3].payload.tested), "3 the first Check is given", check.out.steps);
  must((await next(HARNESS)).out.status === "waiting_at_check", "3 and nothing goes past it");
  await record(HARNESS, 4, { outcome: "as_expected", who_says: "person", got: "All four samples match" });
  for (let step = 5; step <= 7; step += 1) {
    await next(HARNESS);
    await record(HARNESS, step, { done: true });
  }
  await next(HARNESS);
  const wrong = await tell("not_as_expected", HARNESS, "record_step", { making_id: making, step: 8, outcome: "not_as_expected", who_says: "ai", got: "Two dates are the wrong way round" });
  must(/openbuilds_search/.test(wrong.text), "3 not as expected: it says to look for a step that solves it", wrong.text);
  const held = await tell("held", HARNESS, "next_step", { making_id: making, step: 9, set_up: setUp });
  must(held.out.status === "waiting_at_check" && !held.text.includes(invoice[8].payload.text), "3 it can't go on", held.text);
  const forced = await asPerson(HARNESS, `SELECT to_jsonb(public.making_step_copies('${making}', ARRAY[9]))`);
  must(forced.error || !JSON.stringify(forced.value).includes(invoice[8].payload.text.slice(0, 60)), "3 nor by asking the database itself", forced);
  tries.push({ scene: 3, who: "priya", tried: "the step past a Check", refused: forced.error ? (/"code":"(\w{5})"/.exec(forced.error)?.[1] ?? "refused") : "no words" });
  const found = await tell("search", HARNESS, "search", { query: "two dates come out the wrong way round, month first" });
  must(found.out.items[0].build_id === FIX, "3 the step that solves it is first, over a newer one", found.out.items.map((i: Any) => i.title));
  const fix = await tell("fix", HARNESS, "get_piece", { piece: found.out.items[0].piece_id });
  must(fix.text.includes("month, day, year"), "3 and it can be read whole", fix.text);
  await record(HARNESS, 8, { outcome: "as_expected", who_says: "person", got: "Dates are right now" });
  must((await next(HARNESS)).out.steps[0].step === 9, "3 fixed, she goes on");
  await neverPosted(3);

  // ── 4. She closes it ──
  states.making = { list: await page("list_makings"), state: await page("making_state", { _id: making }) };
  must(states.making.list.items[0].on_step === 9 && states.making.list.items[0].title === "Invoice desk", "4 it is in builds you're making, on step 9", states.making.list);
  states.priyaDrafts = await read("builds", `creator_id = '${PRIYA}'`);
  must(states.priyaDrafts.length === 0, "4 it isn't in Drafts", states.priyaDrafts);
  as("amara");
  const signs = {
    makings: await sees("makings"), steps: await sees("making_steps"), list: await page("list_makings"), told: await read("notifications", `recipient_id = '${AMARA}'`), comments: await read("build_comments", `build_id = '${BUILD}'`),
    build: (await read("builds", `id = '${BUILD}'`))[0], reads: await sees("source_reads"),
  };
  states.amaraFinds = signs;
  must([signs.makings, signs.steps, signs.told, signs.comments, signs.reads, signs.list.items].every((l) => l.length === 0) && signs.list.hidden === 0, "4 Amara, signed in, finds no sign of it", signs);
  must(!JSON.stringify(signs).includes(PRIYA) && !JSON.stringify(signs).toLowerCase().includes("priya"), "4 nor its name anywhere she can read", signs.build);
  const peeked = await rpc(null, "making_state", { _id: making });
  must(peeked.error && !JSON.stringify(peeked).includes("Northgate"), "4 and its own id gives her nothing", peeked);
  const hers = await call(CHAT, "next_step", { making_id: making });
  must(hers.error, "4 nor her AI", hers.text);
  await neverPosted(4);

  // ── 5. Another tool carries on, and finishes ──
  as("priya");
  const listed = await tell("carry_on_list", CHAT, "start_making", {});
  must(listed.out.in_progress[0].making_id === making && listed.out.in_progress[0].on_step === 9, "5 another tool finds it, on step 9", listed.out);
  await tell("carry_on", CHAT, "start_making", { making_id: making });
  for (const step of [9, 10]) {
    await next(CHAT);
    await record(CHAT, step, { done: true, ...(step === 9 && { changes: [{ what: "Shows the firm's name in the header", why: "They print it", text: `${invoice[8].payload.text}\n\nPut Northgate Joinery in the header.` }] }) });
  }
  await next(CHAT);
  const last = await tell("last_step", CHAT, "record_step", { making_id: making, step: 11, outcome: "as_expected", who_says: "person", got: "The page adds all four" });
  must(/rebuild\/invoice-desk\?making=/.test(last.text), "5 finished, it gives the address where she can post her version", last.text);
  states.finished = { list: await page("list_makings"), state: await page("making_state", { _id: making }), copies: await page("making_step_copies", { _id: making, _at: states.making.state.steps.map((s: Any) => s.at) }) };
  must(states.finished.list.items[0].state === "finished", "5 and it is finished");
  await neverPosted(5);

  // ── 6. She posts her version. Amara is credited, and hears ──
  const lineage = { parent_build_id: BUILD, root_build_id: BUILD, source_title_at_fork: "Invoice desk", source_handle_at_fork: "amara" };
  await good(`INSERT INTO public.builds (id, creator_id, title, slug, status, ${Object.keys(lineage).join(", ")}, rebuild_note) VALUES ('${VERSION}', '${PRIYA}', 'Invoice desk for Ohio', 'invoice-desk-ohio', 'draft', ${Object.values(lineage).map(lit).join(", ")}, 'Dates are month first')`);
  await good(`INSERT INTO public.build_nodes (id, build_id, position, type, title, payload) VALUES ('${id(43)}', '${VERSION}', 0, 'prompt', 'The reader', ${lit({ text: CHANGED })})`);
  const joined = await rpc(HARNESS, "set_making", { _id: making, _to: { version_id: VERSION } });
  must(joined.error, "6 only she can say it is her version", joined);
  await page("set_making", { _id: making, _to: { version_id: VERSION } });
  as("amara");
  must((await read("notifications", `recipient_id = '${AMARA}'`)).length === 0, "6 while it is a draft, Amara hears nothing");
  as("priya");
  await neverPosted(6, [["her version, posted", `WITH done AS (UPDATE public.builds SET status = 'published' WHERE id = '${VERSION}' RETURNING 1) SELECT count(*) FROM done`]]);
  await byAPerson(async () => {
    const posted = await asPerson(null, `WITH done AS (UPDATE public.builds SET status = 'published', published_at = now() WHERE id = '${VERSION}' RETURNING 1) SELECT count(*) FROM done`);
    must(posted.value === 1, "6 Priya posts it", posted);
  });
  as("amara");
  states.amaraHears = await read("notifications", `recipient_id = '${AMARA}' ORDER BY created_at`);
  must(states.amaraHears.length === 1 && states.amaraHears[0].actor_id === PRIYA && states.amaraHears[0].build_id === VERSION, "6 and Amara hears", states.amaraHears);
  must(!/step|check|making/i.test(states.amaraHears[0].body ?? ""), "6 of the version, and of nothing before it", states.amaraHears[0]);

  // ── 7. Tom's AI prepares a suggestion. He sends it. Amara uses it ──
  as("tom");
  const at = invoice[2];
  const better = `${at.payload.text}\n- If a page has two totals, use the one after VAT.`;
  const prepared = await tell("suggestion", CHAT, "prepare_suggestion", { step: `${ADDRESS}#node-${at.id}`, text: better, what: "Says which of two totals to use", why: "Two of our suppliers print a total before VAT and one after.", content_origin: "mixed", idempotency_key: "re18-walk-0001" });
  must(prepared.out.prepared && prepared.out.difference.some((d: string) => d.includes("two totals")), "7 it is prepared, with what differs", prepared.out);
  states.proposal = (await read("post_proposals", `id = '${prepared.out.proposal_id}'`))[0];
  await neverPosted(7, [["his suggestion, sent", `SELECT to_jsonb(public.send_suggestion('${states.proposal.id}', ${states.proposal.revision}))`]]);
  as("amara");
  must((await read("post_proposals")).length === 0 && (await read("notifications", `recipient_id = '${AMARA}'`)).length === 1, "7 until he sends it, Amara can't see it and isn't told");
  as("tom");
  const comment = await byAPerson(() => page("send_suggestion", { _id: states.proposal.id, _revision: states.proposal.revision })) as string;
  states.comment = (await read("build_comments", `id = '${comment}'`))[0];
  as("amara");
  const heard = await read("notifications", `recipient_id = '${AMARA}' AND actor_id = '${TOM}'`);
  must(heard.length === 1, "7 he sends it, and Amara hears", heard);
  const used = await asPerson(HARNESS, `SELECT to_jsonb(public.use_build_suggestion('${comment}'))`);
  must(used.error, "7 her AI can't use it for her", used);
  tries.push({ scene: 7, who: "amara", tried: "a suggestion, used", refused: /"code":"(\w{5})"/.exec(used.error!)?.[1] ?? "refused" });
  await byAPerson(async () => {
    await good(`UPDATE public.build_nodes SET payload = payload || ${lit({ text: better })}::jsonb, updated_at = now() WHERE id = '${at.id}'`);
    await page("use_build_suggestion", { _comment_id: comment });
  });
  must((await read("build_comments", `id = '${comment}'`))[0].used_at, "7 she uses it");
  as("tom");
  must((await read("notifications", `recipient_id = '${TOM}'`)).some((n) => n.actor_id === AMARA), "7 and Tom hears that she did");
  await neverPosted(7);

  // ── 8. Sam, whose first three steps were in a browser, signs in and they come with them ──
  as("sam");
  const moved = await page("start_making", { _build_id: BUILD, _place: "page", _what: "build", _key: null });
  for (const step of [1, 2, 3]) await page("record_making_step", { _id: moved.id, _at: step, _said: { done: true } });
  states.sam = (await page("list_makings")).items[0];
  must(states.sam.on_step === 4 && states.sam.place === "page", "8 signed in, they are on step 4 in their account", states.sam);
  const theirs = await call(CHAT, "start_making", {});
  must(theirs.out.in_progress.length === 1 && theirs.out.in_progress[0].making_id === moved.id && !theirs.text.includes(making), "8 their AI finds theirs, and not Priya's", theirs.text);
  await neverPosted(8);

  // ── 9. What's new, and two pieces from a collection ──
  as("priya");
  await byAPerson(async () => {
    await good(`INSERT INTO public.follows (follower_id, following_id) VALUES ('${PRIYA}', '${AMARA}'), ('${PRIYA}', '${TOM}')`);
    await good(`INSERT INTO public.build_updates (build_id, note, created_at) VALUES ('${BUILD}', 'Says which of two totals to use', now())`);
    await insert("builds", { id: LETTERS, creator_id: TOM, title: "Client letters", slug: "client-letters", status: "published", published_at: "2026-12-20T10:00:00Z", created_at: "2026-12-20T10:00:00Z", updated_at: "2026-12-20T10:00:00Z" });
    await insert("build_nodes", { id: LETTER_NODE, build_id: LETTERS, position: 0, type: "prompt", title: "Plain English letter", payload: { text: "Write to {client} in plain English. No word a neighbour wouldn't use." }, is_gap: false });
    await insert("build_nodes", { id: TABLE_NODE, build_id: LETTERS, position: 1, type: "prompt", title: "Figures table", payload: { text: "Put the figures in one table, the total last." }, is_gap: false });
    await good(`INSERT INTO public.collections (id, owner_id, title, description, is_public) VALUES ('${SPACE}', '${PRIYA}', 'Letters', '', false)`);
    for (const [n, node, title, text] of [[51, LETTER_NODE, "Plain English letter", "Write to {client} in plain English. No word a neighbour wouldn't use."], [52, TABLE_NODE, "Figures table", "Put the figures in one table, the total last."]] as const) {
      await insert("saved_items", { id: id(n), user_id: PRIYA, kind: "step", build_id: LETTERS, ref: node, source_version: (await read("build_nodes", `id = '${node}'`))[0].updated_at, snapshot: { type: "prompt", title, note: null, payload: { text }, source: { buildId: LETTERS, buildTitle: "Client letters", makerId: TOM } }, created_at: "2026-12-21T10:00:00Z", last_used_at: "2026-12-21T10:00:00Z" });
      await good(`INSERT INTO public.collection_items (collection_id, added_by, item_kind, saved_item_id, position) VALUES ('${SPACE}', '${PRIYA}', 'step', '${id(n)}', ${n})`);
    }
  });
  const news = await tell("whats_new", CHAT, "get_feed", { since: "2026-01-01T00:00:00Z" });
  must(news.out.items.some((i: Any) => i.kind === "change" && i.who === "amara" && i.first_line === "Says which of two totals to use"), "9 what's new has the change that came of Tom's suggestion", news.out.items);
  must(news.out.items.every((i: Any) => ["amara", "tom"].includes(i.who) && i.link), "9 only people she follows, each with an address", news.out.items);
  must((await read("feed_marks")).length === 0, "9 and reading it marked nothing");
  const inside = await tell("collection", CHAT, "search", { collection: SPACE });
  must(inside.out.items.map((i: Any) => i.title).join() === "Plain English letter,Figures table", "9 her collection is listed by title", inside.out.items);
  for (const item of inside.out.items) must((await done(CHAT, "get_piece", { piece: item.piece_id })).attribution.creator_handle === "tom", `9 ${item.title}, with its credit`);
  const both = await tell("two_pieces", CHAT, "export_reuse", { selection: inside.out.items.map((i: Any) => i.piece_id), variable_values: { client: "Mrs Ellis" } });
  must(both.text.includes("Write to Mrs Ellis") && both.out.pieces.every((p: Any) => p.credit_line.includes("@tom")), "9 both are used, and both keep their credit", both.text);
  await neverPosted(9);

  await good("ROLLBACK");
  // The same ids and times each time, so a change in the file is a change in what was done.
  const ids = new Map<string, string>();
  const text = JSON.stringify({ people: PEOPLE, build_id: BUILD, making_id: making, version_id: VERSION, told, states, tries })
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, (one) => /^(00|10|18)0{6}-/.test(one) ? one : ids.get(one) ?? (ids.set(one, `19000000-0000-4000-8000-${String(ids.size).padStart(12, "0")}`), ids.get(one)!))
    .replace(/20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(\+00:00|Z)/g, "2026-12-29T14:31:00Z");
  must(!text.includes(KEY), "no key in anything kept");
  Deno.writeTextFileSync(`${ROOT}e2e/connector/fixtures/there-and-back.json`, `${text}\n`);
  say(`\nrecorded: ${tries.length} tries by a tool, each refused`);
} catch (error) {
  say(`FAIL ${error instanceof Error ? error.stack : error}`);
  code = 1;
}
await stop();
Deno.exit(code);
