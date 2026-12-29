// RE-10 Part 4: plays an AI's part in making a build from each of RE-00's three projects, through the real connector and the real SQL,
// and keeps what the browser walk (e2e/connector/from-output.spec.ts) replays. No model: what it finds is the answer key
// (planted.json) and what it writes is the finished document. On a local database only, from the repository root:
//
//   supabase/tests/local/replay.sh re10
//   (cd supabase/functions/mcp && deno run -A --no-check --no-lock --node-modules-dir=none --import-map deno.json ../../tests/local/re10-record.ts re10)
//
// Reads PGHOST, PGPORT and PGUSER. Each project is one transaction, rolled back. It stops at the first thing that isn't as RE-10 says:
//   1. a tool starts a breakdown and lists the project
//   2. four agents take four passes; one stops, and its pass is offered again
//   3. the builder answers two questions and keeps an agent back, in the browser; the third is answered in the chat
//   4. a second tool carries on, and writes the build in stages
//   5. an exact value is missing from its step: finishing is refused, and nothing changes until it is there
//   6. a read-through finds one more thing, and it gets a home
import { createMcpHandler } from "@modelcontextprotocol/server";

import { judge, type Planted } from "../../../scripts/judge-breakdown.ts";
import { holdsExact, homesOf } from "../../functions/_shared/breakdown/open.ts";
import { keptHereWhy } from "../../functions/_shared/breakdown/kept.ts";
import { documentOf } from "../../functions/_shared/format/index.ts";
import { buildServer } from "../../functions/mcp/index.ts";

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const ROOT = new URL("../../../", import.meta.url).pathname;
const FIXTURES = `${ROOT}e2e/connector/fixtures/from-output`;
const USER = "a0000000-0000-4000-8000-0000000010aa";
/** The member the browser walk signs in as (e2e/pagestate/network.ts). */
const MEMBER = "00000000-0000-4000-8000-00000000beef";
const json = (path: string): Any => JSON.parse(Deno.readTextFileSync(path));

interface Sample {
  what: string;
  kind: string;
  /** Said by the builder about something of their own that isn't in the project: the agent they keep back. */
  agent: string;
  /** A sentence of the finished document the first version leaves out, for the read-through to find, and the step it is in. */
  forgot: { step: string; text: string };
  /** An exact value of a step the first version gets wrong. */
  wrong: { step: string; value: string; instead: string };
  answers: [string, string, string];
}
const SAMPLES: Record<string, Sample> = {
  "invoice-tool": {
    what: "Invoice desk", kind: "software", agent: "late-payment-chaser",
    forgot: { step: "sheet-2", text: " Never drop a row." }, wrong: { step: "sheet-1", value: "DD/MM/YYYY", instead: "the usual way" },
    answers: ["Yes. Because the firm's accounts close then. Someone else's will differ", "Us, and firms like ours that still type invoices in", "No, the firms on the samples are invented"],
  },
  "inbox-workflow": {
    what: "Sort the studio inbox", kind: "automation", agent: "review-replier",
    forgot: { step: "flow-2", text: " Leave every message unread." }, wrong: { step: "flow-2", value: "Could not be sorted", instead: "Unknown" },
    answers: ["Yes. Ours seats 12, so let them change it", "Us, and studios of three or four people", "Leave the pinned message out"],
  },
  "brief-writer": {
    what: "Client briefs", kind: "agent", agent: "price-checker",
    forgot: { step: "first-1", text: " Leave both out." }, wrong: { step: "first-1", value: "Tuesday 9 June", instead: "the full date" },
    answers: ["Yes. Keep everyone to three", "Us, and anyone who writes up a first call", "The client's name and number"],
  },
};

const say = (line: string) => void Deno.stdout.writeSync(new TextEncoder().encode(`${line}\n`));
const must = (said: unknown, label: string, more: unknown = "") => {
  if (said) return say(`ok   ${label}`);
  throw new Error(`${label}\n${typeof more === "string" ? more : JSON.stringify(more)}`.slice(0, 3000));
};

// --- One psql ---------------------------------------------------------------------------------------------------------------------
const psql = new Deno.Command("psql", { args: ["-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=0", "-v", "VERBOSITY=verbose", "-d", Deno.args[0] ?? "re10"], stdin: "piped", stdout: "piped", stderr: "piped" }).spawn();
const stdin = psql.stdin.getWriter();
let out = "";
let err = "";
const collect = async (from: ReadableStream<Uint8Array>, put: (text: string) => void) => {
  for await (const text of from.pipeThrough(new TextDecoderStream())) put(text);
};
void collect(psql.stdout, (text) => (out += text));
void collect(psql.stderr, (text) => (err += text));
let calls = 0;
async function sql(text: string): Promise<{ value: string; error: Any }> {
  const mark = `--done-${++calls}--`;
  out = err = "";
  await stdin.write(new TextEncoder().encode(`${text};\n\\echo ${mark}\n\\warn ${mark}\n`));
  while (!out.includes(mark) || !err.includes(mark)) await new Promise((go) => setTimeout(go, 1));
  const failed = /ERROR:\s+(\w{5}): (.*)/.exec(err);
  return { value: out.slice(0, out.indexOf(mark)).trim(), error: failed && { code: failed[1], message: failed[2], details: /DETAIL:\s+(.*)/.exec(err)?.[1] } };
}
const good = async (text: string): Promise<string> => {
  const { value, error } = await sql(text);
  if (error) throw new Error(`${JSON.stringify(error)}\n${text.slice(0, 400)}`);
  return value;
};
const quoted = (value: unknown) => `'${(typeof value === "string" ? value : JSON.stringify(value)).replaceAll("'", "''")}'`;
const arg = (value: unknown, name = "") => value === null || value === undefined ? "NULL" : typeof value === "number" || typeof value === "boolean" ? String(value)
  : name === "_source_ids" && Array.isArray(value) ? `ARRAY[${value.map(quoted).join(",")}]::uuid[]` : quoted(value);

// --- A signed-in caller: a connected tool, or the builder in their browser when it has no client --------------------------------------
const claims = (client: string | null) => JSON.stringify({ sub: USER, role: "authenticated", aud: "authenticated", ...(client && { client_id: client, scope: "drafts:write sources:read" }), iat: Math.floor(Date.now() / 1000) + 60 });
async function as(client: string | null, text: string) {
  await good(`SAVEPOINT one; SET LOCAL role authenticated; SELECT set_config('request.jwt.claims', ${quoted(claims(client))}, true)`);
  const answer = await sql(text);
  await good(answer.error ? "ROLLBACK TO SAVEPOINT one" : "RESET role; RELEASE SAVEPOINT one");
  return answer;
}
const rpc = async (client: string | null, fn: string, args: Record<string, unknown>) => {
  const { value, error } = await as(client, `SELECT to_jsonb(public.${fn}(${Object.entries(args).map(([name, v]) => `${name} => ${arg(v, name)}`).join(", ")}))`);
  return { data: value ? JSON.parse(value) : null, error };
};
/** As much of PostgREST as the breakdown and draft tools read with. */
function clientOf(client: string) {
  const from = (table: string) => {
    let columns = "*";
    let one = false;
    let tail = "";
    const where: string[] = [];
    const chain: Any = {
      select: (c: string) => ((columns = c), chain),
      eq: (c: string, v: unknown) => (where.push(`${c}::text = ${quoted(String(v))}`), chain),
      in: (c: string, v: string[]) => (where.push(`${c}::text IN (${v.map(quoted).join(",") || "NULL"})`), chain),
      is: (c: string) => (where.push(`${c} IS NULL`), chain),
      order: (c: string) => ((tail = ` ORDER BY ${c}${tail}`), chain),
      limit: (n: number) => ((tail += ` LIMIT ${n}`), chain),
      range: (a: number, b: number) => ((tail += ` OFFSET ${a} LIMIT ${b - a + 1}`), chain),
      maybeSingle: () => ((one = true), chain),
      overrideTypes: () => chain,
      then: (ok: Any, no: Any) => as(client, `SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]') FROM (SELECT ${columns} FROM public.${table}${where.length ? ` WHERE ${where.join(" AND ")}` : ""}${tail}) t`)
        .then(({ value, error }) => ({ data: error ? null : one ? (JSON.parse(value)[0] ?? null) : JSON.parse(value), error })).then(ok, no),
    };
    return chain;
  };
  return { from, rpc: (fn: string, args: Record<string, unknown> = {}) => rpc(client, fn, args) } as Any;
}
async function call(client: string, name: string, args: Any) {
  const handler = createMcpHandler(() => buildServer(clientOf(client), { id: USER, email: "re10@example.com", scopes: null } as Any, () => Date.now()));
  const res = await handler.fetch(new Request("https://example.supabase.co/functions/v1/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: `openbuilds_${name}`, arguments: args } }),
  }));
  const raw = await res.text();
  const { result, error } = JSON.parse(raw.includes("data: ") ? raw.split("\n").filter((l) => l.startsWith("data: ")).pop()!.slice(6) : raw);
  if (error) throw new Error(JSON.stringify(error));
  return { error: result.isError === true, text: result.content.map((c: Any) => c.text).join("\n") as string, out: result.structuredContent as Any };
}
const done = async (client: string, name: string, args: Any) => {
  const answer = await call(client, name, args);
  if (answer.error) throw new Error(`${name}: ${answer.text.slice(0, 2500)}`);
  return answer.out;
};

// --- What the tool knows ----------------------------------------------------------------------------------------------------------
function filesIn(dir: string, under = ""): string[] {
  return [...Deno.readDirSync(dir)].sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((e) => (e.isDirectory ? filesIn(`${dir}/${e.name}`, `${under}${e.name}/`) : [`${under}${e.name}`]));
}
const keyOf = (path: string) => path.replace(/[^A-Za-z0-9._-]/g, ":").replace(/^[^A-Za-z0-9]+/, "").slice(0, 80);
const edit = (value: Any, was: string, now: string): Any => typeof value === "string" ? value.replaceAll(was, now) : Array.isArray(value) ? value.map((v) => edit(v, was, now)) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, edit(v, was, now)])) : value;
const stepsOf = (doc: Any): Any[] => doc.sessions.flatMap((s: Any) => s.steps);

/** The answer key as findings: each detail with the value the document writes, and the one place that holds it. */
function detailsOf(planted: Planted, doc: Any): Any[] {
  const homes = homesOf(doc);
  const steps = new Map(stepsOf(doc).map((s) => [s.key, s]));
  const likely = new Map(judge(planted, doc).details.map((d) => [d.key, d.where]));
  return planted.details.flatMap((d) => {
    const from = [...new Set(d.hidden_in.map((h) => keyOf(h.file)))];
    // A value the document writes in capitals or not is still that value: the judge doesn't mind, the server does.
    const spelt = (group: string[]) => group.flatMap((v) => [v, v[0].toUpperCase() + v.slice(1), v[0].toLowerCase() + v.slice(1)]).find((v) => [...homes.values()].some((text) => holdsExact(text, v)));
    const exact = (d.exact ?? []).map((group) => spelt(group) ?? must(false, `${d.key} is in the document`, group));
    const at = (values: Any[]) => [...homes].find(([key, text]) => (key === "result" || steps.has(key)) && values.every((v) => holdsExact(text, v)))?.[0];
    const base = { subject: d.subject, text: d.text, known: "seen", from };
    const home = (key: string) => ({ how: key === "result" ? "said" : steps.get(key).kind === "check" ? "checked" : steps.get(key).kind === "manual" ? "set_up" : "said", in: key });
    if (!exact.length) return [{ detail: { key: d.key, ...base }, home: home(likely.get(d.key)?.find((k) => steps.has(k)) ?? stepsOf(doc)[0].key) }];
    const whole = at(exact);
    if (whole && exact.length <= 10) return [{ detail: { key: d.key, ...base, exact }, home: home(whole) }];
    return exact.map((value, n) => ({ detail: { key: `${d.key}-${n + 1}`, ...base, exact: [value] }, home: home(at([value])!) }));
  });
}

// --- The walk's first six steps -----------------------------------------------------------------------------------------------------
async function play(name: string) {
  const sample = SAMPLES[name];
  const planted: Planted = json(`${FIXTURES}/${name}/planted.json`);
  const doc = json(name === "invoice-tool" ? `${ROOT}supabase/functions/_shared/format/examples/from-output.json` : `${FIXTURES}/${name}/document.json`);
  say(`\n${name}`);
  await good(`BEGIN; INSERT INTO auth.users (id, email, invited_at) VALUES ('${USER}', 're10@example.com', now()) ON CONFLICT DO NOTHING;
    INSERT INTO public.profiles (id, username) VALUES ('${USER}', 're10_a') ON CONFLICT (id) DO NOTHING;
    INSERT INTO public.connector_permissions (user_id, client_id, sources_read) VALUES ('${USER}', 'claude-code', true), ('${USER}', 'claude', true) ON CONFLICT DO NOTHING`);
  const story: Any[] = [];
  const see = async (at: string, id: string) => {
    const row = JSON.parse(await good(`SELECT to_jsonb(b) FROM public.breakdowns b WHERE id = '${id}'`));
    const { units, details, questions, passes } = (await rpc(null, "breakdown_state", { _id: id, _text: true })).data;
    story.push({ at, row, units, details, questions, passes });
  };

  // 1
  const FIRST = "claude-code";
  const started = await done(FIRST, "start_breakdown", { what: sample.what, kind: sample.kind, theirs_to_share: true });
  const id = started.breakdown_id as string;
  must(started.saved && started.passes[0].stage === "list", "1 a tool starts it, and is given the list");
  const files = filesIn(`${FIXTURES}/${name}/project`);
  const units: Any[] = files.map((path) => ({ key: keyOf(path), area: "project", kind: "file", name: path }));
  units.push({ key: sample.agent, area: "project", kind: "agent", name: `.claude/agents/${sample.agent}.md` });
  await done(FIRST, "record_findings", { breakdown_id: id, pass_id: started.passes[0].pass_id, units, pass_done: {} });
  await see("listed", id);

  // 2
  const all = detailsOf(planted, doc);
  const agentKey = sample.agent;
  const kept = { key: "kept-agent", subject: "ai", text: `Another agent of the builder's, ${sample.agent}, runs after this one`, known: "told", from: [sample.agent] };
  const finish = async (client: string, p: Any) => {
    const mine = p.stage !== "read" ? [] : all.map((x) => x.detail).filter((d) => d.subject === p.subject && d.from.some((u: string) => p.units.some((x: Any) => x.key === u)));
    if (p.stage === "read" && p.subject === "ai" && p.units.some((u: Any) => u.key === sample.agent)) mine.push(kept);
    const given = {
      breakdown_id: id, pass_id: p.pass_id, details: mine,
      units: p.units.map((u: Any) => ({ key: u.key, state: "read", ...(p.stage === "again" && { nothing_here: true }) })),
      questions: p.stage !== "questions" || p.about.length ? [] : [
        { key: "q-1", text: planted.ask[0].question, guess: sample.answers[0].replace(/^Yes\. /, ""), details: all.some((x) => x.detail.key === planted.ask[0].about) ? [planted.ask[0].about] : [] },
        { key: "q-2", text: "Who is it for?" },
        { key: "q-3", text: "Is there anything in it that readers shouldn't see?" },
      ],
      homes: p.stage !== "plan" ? [] : [...all.map((x) => ({ detail: x.detail.key, ...x.home })), { detail: kept.key, how: "carried", in: agentKey }],
      pass_done: p.stage === "read" && !mine.length ? { nothing: true } : {},
    };
    const got = await done(client, "record_findings", given);
    must(got.pass?.done !== false, `  ${p.stage}${p.subject ? ` ${p.subject}` : ""}`, got);
  };
  const four: Any[] = [];
  for (let agent = 0; agent < 4; agent += 1) four.push((await done(FIRST, "next_pass", { breakdown_id: id })).passes[0]);
  const what = (p: Any) => JSON.stringify([p.subject, p.units.map((u: Any) => u.key)]);
  must(new Set(four.map(what)).size === 4, "2 four agents are given four passes", four.map((p) => p.subject));
  for (const p of four.slice(0, 3)) await finish(FIRST, p);
  await good(`UPDATE public.breakdown_passes SET lent_until = now() - interval '1 minute' WHERE id = '${four[3].pass_id}'`);
  const again = (await done(FIRST, "next_pass", { breakdown_id: id })).passes[0];
  must(what(again) === what(four[3]) && again.pass_id !== four[3].pass_id, "2 the one that stopped has its pass offered again", [what(again), what(four[3])]);
  await finish(FIRST, again);
  await see("reading", id);
  for (let i = 0; i < 60; i += 1) {
    const [p] = (await done(FIRST, "next_pass", { breakdown_id: id })).passes;
    if (!p) throw new Error("no pass, and nothing is written");
    if (p.stage === "write" || (p.stage === "questions" && p.about.length)) {
      if (p.stage === "questions") await done(FIRST, "record_findings", { breakdown_id: id, pass_id: p.pass_id, pass_done: {} });
      break;
    }
    await finish(FIRST, p);
  }
  await see("asked", id);

  // 3: as Drafts sends it. The walk checks the page sends the same.
  const builder = [
    { answers: [{ question: "q-1", answer: sample.answers[0] }] },
    { answers: [{ question: "q-2", answer: sample.answers[1] }] },
    { homes: [{ detail: kept.key, how: "kept_back", why: keptHereWhy(agentKey) }] },
  ];
  for (const findings of builder) {
    const { error } = await rpc(null, "record_findings", { _id: id, _findings: findings });
    must(!error, "3 the builder, in the browser", error);
  }
  await see("answered", id);

  // 4
  const SECOND = "claude";
  const picked = await done(SECOND, "start_breakdown", { breakdown_id: id });
  must(picked.breakdown_id === id, "4 a second tool carries it on");
  await done(SECOND, "record_findings", { breakdown_id: id, answers: [{ question: "q-3", answer: sample.answers[2] }] });
  const { forgot, wrong } = sample;
  const stepWith = (from: Any, key: string) => stepsOf(from).find((s) => s.key === key);
  must(JSON.stringify(stepWith(doc, forgot.step)).includes(forgot.text) && JSON.stringify(stepWith(doc, wrong.step)).includes(wrong.value), "  the first version is less than the finished one");
  const swap = (from: Any, key: string, was: string, now: string) => ({ ...from, sessions: from.sessions.map((s: Any) => ({ ...s, steps: s.steps.map((t: Any) => (t.key === key ? edit(t, was, now) : t)) })) });
  const without = swap(doc, forgot.step, forgot.text, "");
  const first = swap(without, wrong.step, wrong.value, wrong.instead);
  const { links = [], gaps = [], classification, parts, sessions, result, ...frame } = first;
  let draft = await done(SECOND, "create_draft", {
    document: { ...frame, result: { ...result, files: undefined }, parts: [parts[0]], sessions: [sessions[0]] }, breakdown_id: id, writing: true, client: "claude",
  });
  must(draft.writing && draft.left_open > 0, "4 the first part is stored, and what is open is counted", draft);
  const send = async (more: Any) => {
    const answer = await call(SECOND, "update_draft", { draft_id: draft.draft_id, base_revision: draft.revision, breakdown_id: id, ...more });
    if (!answer.error) draft = { ...draft, revision: answer.out.revision, writing: answer.out.writing, left_open: answer.out.left_open };
    return answer;
  };
  for (const [n, session] of sessions.slice(1).entries()) {
    const part = parts.find((p: Any) => p.sessions.includes(session.key));
    const answer = await send({ patches: [{ op: "add_part", part: { key: part.key, name: part.name } }, { op: "add_session", into: part.key, session }] });
    must(!answer.error, `4 part ${n + 2} is added`, answer.text);
  }
  const rest = await send({ patches: [...links.map((link: Any) => ({ op: "add_link", link })), { op: "set_result", result }, { op: "set_gaps", gaps }, { op: "set_classification", classification }] });
  must(!rest.error, "4 then its links, output, gaps and classification", rest.text);

  // 5
  const before = await good(`SELECT md5(string_agg(n::text, '|' ORDER BY id)) || (SELECT revision FROM public.composed_drafts WHERE build_id = '${draft.draft_id}') FROM public.build_nodes n WHERE build_id = '${draft.draft_id}'`);
  const no = await send({ patches: [], writing: false });
  must(no.error && /Nothing was (stored|changed)/.test(no.text), "5 with an exact value missing from its step, finishing is refused", no.text);
  must(before === await good(`SELECT md5(string_agg(n::text, '|' ORDER BY id)) || (SELECT revision FROM public.composed_drafts WHERE build_id = '${draft.draft_id}') FROM public.build_nodes n WHERE build_id = '${draft.draft_id}'`), "5 and nothing changed");
  const yes = await send({ patches: [{ op: "replace", key: wrong.step, step: stepWith(without, wrong.step) }], writing: false });
  must(!yes.error && yes.out.left_open === 0 && yes.out.writing === false, "5 with it there, the draft is finished and nothing is open", yes.text);

  // 6
  await done(SECOND, "record_findings", { breakdown_id: id, details: [{ key: "read-through-1", subject: "rules", text: forgot.text.trim(), exact: [forgot.text.trim().replace(/\.$/, "")], known: "seen", from: [units[0].key] }] });
  must((await done(SECOND, "check_breakdown", { breakdown_id: id })).open.detail_no_home === 1, "6 a read-through finds one more thing, and it is open");
  await done(SECOND, "record_findings", { breakdown_id: id, homes: [{ detail: "read-through-1", how: "said", in: forgot.step }] });
  must((await done(SECOND, "check_breakdown", { breakdown_id: id })).open.exact_not_in_home === 1, "6 given a home that doesn't say it yet, it is still open");
  const last = await send({ patches: [{ op: "replace", key: forgot.step, step: stepWith(doc, forgot.step) }] });
  must(!last.error && last.out.left_open === 0, "6 said there, nothing is open", last.text);
  const ended = await done(SECOND, "next_pass", { breakdown_id: id });
  must(ended.passes.length === 0 && ended.last_steps, "6 and no work is left", ended);
  await see("drafted", id);

  const stored = documentOf(((await rpc(SECOND, "composed_draft_state", { _draft_id: draft.draft_id, _for: "read" })).data) as Any).document;
  const judged = judge(planted, stored);
  const missed = judged.details.filter((d) => d.exact && !d.found).map((d) => d.key);
  must(missed.length === 0 && judged.leaked.length === 0, `9 the stored draft holds all ${judged.details.filter((d) => d.exact).length} exact details, and nothing it mustn't`, { missed, leaked: judged.leaked.map((l) => l.kind) });

  const rows = async (table: string, order: string, where = "build_id") => JSON.parse(await good(`SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY ${order}), '[]') FROM public.${table} t WHERE ${where} = '${draft.draft_id}'`));
  const line = async () => JSON.parse(await good(`UPDATE public.builds SET status = 'published', published_at = now() WHERE id = '${draft.draft_id}'; SELECT to_jsonb(public.composed_line('${draft.draft_id}'))`));
  const recorded = {
    breakdown_id: id, build_id: draft.draft_id, agent: agentKey, builder, story,
    rows: { builds: await rows("builds", "id", "id"), build_nodes: await rows("build_nodes", "position, id"), build_sessions: await rows("build_sessions", "position"), composed_drafts: await rows("composed_drafts", "build_id") },
    composed_line: await line(),
  };
  await good("ROLLBACK");
  Deno.writeTextFileSync(`${FIXTURES}/${name}/recorded.json`, `${settled(recorded)}\n`);
}

/** The same ids and times each time it is recorded, so a change in the file is a change in what was done. */
function settled(value: unknown): string {
  const ids = new Map<string, string>([[USER, MEMBER]]);
  return JSON.stringify(value, null, 1)
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, (id) => ids.get(id) ?? (ids.set(id, `10000000-0000-4000-8000-${String(ids.size).padStart(12, "0")}`), ids.get(id)!))
    .replace(/"20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(\+00:00|Z)"/g, '"2026-12-18T14:31:00Z"')
    .replaceAll("re10_a", "amara");
}

let code = 0;
try {
  for (const name of Object.keys(SAMPLES)) await play(name);
  say("\nrecorded");
} catch (error) {
  say(`FAIL ${error instanceof Error ? error.stack : error}`);
  code = 1;
}
await stdin.write(new TextEncoder().encode("ROLLBACK;\n\\q\n"));
await psql.status;
Deno.exit(code);
