// RE-06 Part 5, through the real rows and the real SQL, on a local database only (from the repository root):
//   supabase/tests/local/replay.sh re06
//   npx tsx supabase/tests/local/re06-stages.ts re06
// Reads PGHOST, PGPORT and PGUSER. What it writes it takes out again: each draft is made in a transaction that is rolled back.
//
//   1. each example, created, read back with documentOf and checked: no errors, and the same document but for what is listed
//   2. each example made in five stages is the example made in one, row by row
//   3. a step added first, in the middle and last, a step moved within and between sessions: the order a reader sees
//   4. a draft of 600 steps and pieces: how long one more step takes
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

import { changeDraft, checkBuild, type DraftChangeIn, documentOf, draftOf, type DraftState, pagesOf } from "../../functions/_shared/format/index.ts";

const say = (line: string) => void process.stdout.write(`${line}\n`);

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const USER = "a0000000-0000-4000-8000-0000000006aa";
const CLAIMS = JSON.stringify({ sub: USER, role: "authenticated", aud: "authenticated", client_id: "re06-client", scope: "drafts:write sources:read", iat: Math.floor(Date.now() / 1000) + 60 });
const example = (name: string): Any => JSON.parse(readFileSync(`supabase/functions/_shared/format/examples/${name}.json`, "utf8"));

/** One psql, one transaction, answers one line each. */
const psql = spawn("psql", ["-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=0", "-d", process.argv[2] ?? "re06"], { stdio: ["pipe", "pipe", "pipe"] });
let out = "";
let err = "";
psql.stdout.on("data", (chunk) => (out += chunk));
psql.stderr.on("data", (chunk) => (err += chunk));
let calls = 0;
async function sql(text: string): Promise<string> {
  const mark = `--done-${++calls}--`;
  out = err = "";
  psql.stdin.write(`${text};\n\\echo ${mark}\n`);
  while (!out.includes(mark)) await new Promise((go) => setTimeout(go, 1));
  await new Promise((go) => setTimeout(go, 1));
  if (/ERROR/.test(err)) throw new Error(err.trim().slice(0, 600));
  return out.slice(0, out.indexOf(mark)).trim();
}
const quoted = (value: unknown) => `'${(typeof value === "string" ? value : JSON.stringify(value)).replaceAll("'", "''")}'`;

let failed = 0;
const ok = (said: boolean, label: string, more = "") => {
  if (!said) failed++;
  say(`${said ? "ok  " : "FAIL"} ${label}${said ? "" : `\n     ${more.slice(0, 1500)}`}`);
};

let known: Set<string>;
async function begin() {
  await sql(`BEGIN; SET LOCAL role postgres;
    INSERT INTO auth.users (id, email, invited_at) VALUES ('${USER}', 're06@example.com', now()) ON CONFLICT DO NOTHING;
    INSERT INTO public.profiles (id, username) VALUES ('${USER}', 're06_a') ON CONFLICT (id) DO NOTHING;
    INSERT INTO public.connector_permissions (user_id, client_id, sources_read) VALUES ('${USER}', 're06-client', true) ON CONFLICT DO NOTHING`);
  known = new Set((await sql("SELECT key FROM public.node_types")).split("\n"));
  await sql(`SET LOCAL role authenticated; SELECT set_config('request.jwt.claims', ${quoted(CLAIMS)}, true)`);
}
const end = () => sql("ROLLBACK");
async function create(doc: Any): Promise<string> {
  const checked = checkBuild(doc);
  if (checked.errors.length) throw new Error(JSON.stringify(checked.errors.slice(0, 5)));
  const rows = { ...draftOf(doc, (t) => known.has(t)), secrets_removed: [] };
  return JSON.parse(await sql(`SELECT public.create_composed_draft(${quoted(rows)}::jsonb, ${quoted({ errors: [], counts: checked.counts, classification: checked.classification })}::jsonb)`)).build_id;
}
const read = async (id: string, why = "read"): Promise<DraftState> => JSON.parse(await sql(`SELECT public.composed_draft_state('${id}', '${why}')`));
async function change(id: string, changes: DraftChangeIn[]) {
  const state = await read(id, "change");
  const made = changeDraft(state, changes, (t) => known.has(t));
  if (made.refused.length || made.errors.length) throw new Error(JSON.stringify([made.refused, made.errors]));
  const answer = JSON.parse(await sql(`SELECT public.update_composed_draft('${id}', ${state.record?.revision}, ${quoted(made.rows)}::jsonb)`));
  if (answer.stale) throw new Error("stale");
  return answer;
}

/** Everything the draft is, by key: no id, no typed key, no time. */
async function plain(id: string): Promise<Any> {
  const state = await read(id);
  const names = new Map<string, string>(state.nodes.map((n) => [n.id, n.key ?? n.id]));
  for (const [key, meta] of Object.entries((state.build.making as Any).sessions_meta)) names.set(key, `session ${(meta as Any).composed_key}`);
  const swap = (value: Any): Any => typeof value === "string" ? (names.get(value) ?? value) : Array.isArray(value) ? value.map(swap) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([k, v]) => [names.get(k) ?? k, swap(v)]).sort(([a], [b]) => (a < b ? -1 : 1))) : value;
  // A gap in the numbers is no difference: the order is what is kept.
  const order = [...state.nodes].sort((a, b) => Number(a.parent_id !== null) - Number(b.parent_id !== null) || String(names.get(a.parent_id ?? "")).localeCompare(String(names.get(b.parent_id ?? ""))) || (a.position ?? 0) - (b.position ?? 0));
  const record = state.record as Any;
  const rest = await sql(`SELECT jsonb_build_object('rebuilt', rebuilt, 'ai_written', ai_written, 'counts', counts, 'tools', tools, 'description_ai', description_ai,
      'made_with', (SELECT made_with FROM public.builds WHERE id = build_id), 'sessions', (SELECT jsonb_agg(session_key ORDER BY position) FROM public.build_sessions s WHERE s.build_id = c.build_id))
    FROM public.composed_drafts c WHERE build_id = '${id}'`);
  const extra = JSON.parse(rest);
  extra.ai_written.sort((a: string, b: string) => String(names.get(a)).localeCompare(String(names.get(b))));
  // The tools are the same tools, in the order their sessions came.
  extra.made_with.sort();
  extra.tools.sort();
  const uses = (n: Any) => ({ ...n, payload: { ...n.payload, ...(n.payload.uses && { uses: [...n.payload.uses].sort((a, b) => String(names.get(a.node_id)).localeCompare(String(names.get(b.node_id)))) }) } });
  return swap({
    build: state.build,
    record: { values: record.values, gaps: record.gaps, classification: record.classification, skipped: record.skipped },
    nodes: order.map(({ id: _id, position: _p, ...n }) => uses(n)),
    events: state.events,
    ...extra,
  });
}
const differ = (a: Any, b: Any, at = ""): string[] => {
  if (isDeepStrictEqual(a, b)) return [];
  if (a && b && typeof a === "object" && typeof b === "object") return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => differ(a[k], b[k], `${at}/${k}`));
  return [`${at}: ${JSON.stringify(a)?.slice(0, 120)} | ${JSON.stringify(b)?.slice(0, 120)}`];
};

/** The document as five sends: its frame and first step, more steps out of order, pieces, sessions, and the rest. */
async function inFive(doc: Any): Promise<string> {
  const whole = structuredClone(doc);
  const [first, ...others] = whole.sessions;
  const steps = first.steps;
  const [one] = steps;
  const { links = [], gaps, classification, parts = [], ...frame } = whole;
  const kept = one.pieces.slice(0, 1);
  // 1. The frame, one session and one step, with the parts it is in.
  const id = await create({
    ...frame,
    result: { summary: { value: "Being written", source: "ai_written" } },
    parts: parts.filter((p: Any) => p.sessions.includes(first.key)).slice(0, 1).map((p: Any) => ({ ...p, sessions: [first.key] })),
    sessions: [{ ...first, pieces: [], steps: [{ ...one, pieces: kept }] }],
  });
  // 2. The last step, then those between, each after the one before it; the first step's other pieces.
  const between: DraftChangeIn[] = steps.length > 1 ? [{ op: "add_step", into: first.key, step: steps[steps.length - 1] }] : [];
  let last = one.key;
  for (const step of steps.slice(1, -1)) {
    between.push({ op: "add_step", into: first.key, after: last, step });
    last = step.key;
  }
  await change(id, [...one.pieces.slice(1).map((piece: Any): DraftChangeIn => ({ op: "add_piece", into: one.key, piece })), ...between, ...parts.filter((p: Any) => !p.sessions.includes(first.key)).map((p: Any): DraftChangeIn => ({ op: "add_part", part: { key: p.key, name: p.name } }))]);
  // 3. The other sessions, last first, each put before the ones already there, half of each session's steps held back.
  const partOf = (key: string) => parts.find((p: Any) => p.sessions.includes(key))?.key;
  await change(id, [...others].reverse().map((session: Any): DraftChangeIn => ({ op: "add_session", after: first.key, ...(partOf(session.key) && { into: partOf(session.key) }), session: { ...session, steps: session.steps.filter((_: Any, i: number) => i % 2 === 0) } })));
  // 4. The steps held back.
  await change(id, others.flatMap((session: Any) => session.steps.flatMap((step: Any, i: number): DraftChangeIn[] => (i % 2 === 1 ? [{ op: "add_step", into: session.key, after: session.steps[i - 1].key, step }] : []))));
  // 5. Links, the Result, the gaps and the classification.
  await change(id, [...links.map((link: Any): DraftChangeIn => ({ op: "add_link", link })), { op: "set_result", result: whole.result }, { op: "set_gaps", gaps: gaps ?? [] }, { op: "set_classification", classification: classification ?? {} }]);
  return id;
}

try {
  for (const name of ["from-output", "iht", "n8n"]) {
    await begin();
    const doc = example(name);
    const id = await create(doc);
    const state = await read(id);
    const back = documentOf(state);
    const errors = checkBuild(back.document).errors;
    ok(errors.length === 0, `1 ${name}: created, read and checked, with no errors`, JSON.stringify(errors.slice(0, 8)));
    const count = (d: Any) => { const { steps, sessions, commands, written_prompts, rebuilt } = { ...checkBuild(d).counts, rebuilt: checkBuild(d).counts.by_source.rebuilt }; return { steps, sessions, commands, written_prompts, rebuilt }; };
    ok(isDeepStrictEqual(count(doc), count(back.document)), `1 ${name}: the same sessions, steps, commands and prompts`, JSON.stringify([count(doc), count(back.document)]));
    const texts = (d: Any) => d.sessions.map((s: Any) => [s.key, s.steps.map((t: Any) => [t.key, t.kind, t.text, t.fields, t.details, t.worked_from, t.pieces.map((p: Any) => p.key).sort()])]);
    ok(isDeepStrictEqual(texts(doc), texts(back.document)), `1 ${name}: every step word for word, with its fields, details and pieces`, differ(texts(doc), texts(back.document)).join("\n"));
    say(`     can't be said: ${back.unsaid.length} ${JSON.stringify(back.unsaid.slice(0, 3))}; changed: ${back.changed_by_builder.length}`);
    const pages = pagesOf(back.document, 10_000);
    ok(pages.length > 0 && pages.every((p) => JSON.stringify(p).length < 40_000), `1 ${name}: in ${pages.length} pages`);
    const stages = await inFive(doc);
    const difference = differ(await plain(id), await plain(stages));
    ok(difference.length === 0, `2 ${name}: five stages equal one`, difference.join("\n     "));
    await end();
  }

  await begin();
  const id = await create(example("from-output"));
  const steps = async (session: string) => (documentOf(await read(id)).document.sessions as Any[]).find((s) => s.key === session).steps.map((s: Any) => s.key);
  const [a, b] = example("from-output").sessions;
  const step = (key: string): Any => ({ key, kind: "prompt", text: { value: `Do ${key}`, source: "written_from_output" }, pieces: [{ key: `${key}.1`, kind: "code", role: "came_back", order: 1, name: { value: "a.ts", source: "ai_written" }, fields: { code: { value: `const ${key.replace("-", "_")} = 1;`, source: "ai_written" } } }] });
  const keys = a.steps.map((s: Any) => s.key);
  await change(id, [{ op: "add_step", into: a.key, after: null, step: step("n-first") }, { op: "add_step", into: a.key, after: keys[1], step: step("n-middle") }, { op: "add_step", into: a.key, step: step("n-last") }]);
  const want = ["n-first", keys[0], keys[1], "n-middle", ...keys.slice(2), "n-last"];
  ok(isDeepStrictEqual(await steps(a.key), want), "3 added first, in the middle and last", JSON.stringify([await steps(a.key), want]));
  await change(id, [{ op: "move_step", key: "n-last", after: null }]);
  ok(isDeepStrictEqual(await steps(a.key), ["n-last", ...want.slice(0, -1)]), "3 moved to first in its session", JSON.stringify(await steps(a.key)));
  await change(id, [{ op: "move_step", key: "n-middle", into: b.key, after: b.steps[0].key }]);
  ok((await steps(b.key))[1] === "n-middle" && !(await steps(a.key)).includes("n-middle"), "3 moved into another session, after its first step", JSON.stringify(await steps(b.key)));
  const moved = await read(id);
  const made = moved.nodes.find((n) => n.key === "n-middle.1");
  const maker = moved.nodes.find((n) => n.key === "n-middle");
  ok(made?.payload?.session === maker?.payload?.session && made?.payload?.made_by === maker?.id && !made?.changed && !maker?.changed, "3 what it brought back went with it, and neither reads as changed by the builder");
  const last = [...moved.nodes].filter((n) => n.parent_id === null).sort((x, y) => (x.position ?? 0) - (y.position ?? 0)).pop();
  ok(last?.type === "result", "3 the Result is still last");
  await end();

  await begin();
  const big = example("from-output");
  big.links = [];
  big.gaps = [];
  delete big.parts;
  big.sessions = [{ ...big.sessions[0], steps: [] }];
  const bigId = await create(big);
  for (let send = 0; send < 3; send++) {
    await change(bigId, Array.from({ length: 95 }, (_, i): DraftChangeIn => { const s = step(`n-${send}-${i}`); s.text.value += " word".repeat(180); s.pieces[0].fields.code.value += "\n// line".repeat(60) + send + i; return { op: "add_step", into: big.sessions[0].key, step: s }; }));
  }
  const from = performance.now();
  const before = await read(bigId, "change");
  const readIn = performance.now() - from;
  await change(bigId, [{ op: "add_step", into: big.sessions[0].key, after: null, step: step("n-more") }]);
  say(`     ${before.nodes.length} steps and pieces, ${JSON.stringify(before).length.toLocaleString("en-GB")} characters: read in ${Math.round(readIn)} ms, one more first in ${Math.round(performance.now() - from - readIn)} ms`);
  let refusal = "none";
  try {
    await change(bigId, Array.from({ length: 30 }, (_, i): DraftChangeIn => ({ op: "add_step", into: big.sessions[0].key, step: step(`n-over-${i}`) })));
  } catch (error) {
    refusal = String(error);
  }
  ok(/too large/.test(refusal) && /"limit" ?: ?600/.test(refusal), "4 past 600 steps and pieces, the change is refused and says the limit", refusal);
  await end();
} catch (error) {
  ok(false, "ran to the end", String((error as Error).stack));
} finally {
  psql.stdin.end();
}
say(failed === 0 ? "\nRE-06 stages: all ok" : `\nRE-06 stages: ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
