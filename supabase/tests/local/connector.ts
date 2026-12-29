// The connector over the real SQL, for the recorders (re10-record.ts, re14-record.ts, re18-record.ts): the server in this process, each database call
// through one psql, as a tool or as the person in their browser. On a local database only. Reads PGHOST, PGPORT and PGUSER; the
// database's name is the first argument.
import { createMcpHandler } from "@modelcontextprotocol/server";

import { buildServer } from "../../functions/mcp/index.ts";

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
export const USER = "a0000000-0000-4000-8000-0000000010aa";
/** Who is signed in, for the walks with more than one person (re18-record.ts). */
let person = USER;
export const become = (id: string) => void (person = id);

export const say = (line: string) => void Deno.stdout.writeSync(new TextEncoder().encode(`${line}\n`));
export const must = (said: unknown, label: string, more: unknown = "") => {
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
export const good = async (text: string): Promise<string> => {
  const { value, error } = await sql(text);
  if (error) throw new Error(`${JSON.stringify(error)}\n${text.slice(0, 400)}`);
  return value;
};
const quoted = (value: unknown) => `'${(typeof value === "string" ? value : JSON.stringify(value)).replaceAll("'", "''")}'`;
/** Which arguments are Postgres arrays, by function: the rest of the lists are jsonb. */
let arrays: Promise<Map<string, string>> | null = null;
const readArrays = async () => new Map((await good(`SELECT p.proname || '.' || a.name || '=' || a.type::regtype FROM pg_proc p CROSS JOIN LATERAL unnest(p.proargnames[1:p.pronargs], p.proargtypes::oid[]) a(name, type)
  WHERE p.pronamespace = 'public'::regnamespace AND a.type::regtype::text LIKE '%[]'`)).split("\n").map((line) => line.split("=") as [string, string]));
const arg = (value: unknown, type?: string) => value === null || value === undefined ? "NULL" : typeof value === "number" || typeof value === "boolean" ? String(value)
  : type && Array.isArray(value) ? `ARRAY[${value.map(quoted).join(",")}]::${type}` : quoted(value);

// --- A signed-in caller: a connected tool, or the builder in their browser when it has no client --------------------------------------
const claims = (client: string | null) => JSON.stringify({ sub: person, role: "authenticated", aud: "authenticated", ...(client && { client_id: client, scope: "drafts:write sources:read proposals:write" }), iat: Math.floor(Date.now() / 1000) + 60 });
/** One at a time: the server asks some things together, and there is one psql. */
let last: Promise<unknown> = Promise.resolve();
function as(client: string | null, text: string): Promise<{ value: string; error: Any }> {
  const mine = last.then(() => inTurn(client, text));
  last = mine.catch(() => {});
  return mine;
}
async function inTurn(client: string | null, text: string) {
  await good(`SAVEPOINT one; SET LOCAL role authenticated; SELECT set_config('request.jwt.claims', ${quoted(claims(client))}, true)`);
  const answer = await sql(text);
  await good(answer.error ? "ROLLBACK TO SAVEPOINT one" : "RESET role; RELEASE SAVEPOINT one");
  return answer;
}
let sets: Promise<Set<string>> | null = null;
/** Told each question to a function and its answer: what re14-record.ts keeps. */
let told: ((fn: string, args: unknown, answer: { data: Any; error: Any }) => void) | null = null;
export const tap = (to: NonNullable<typeof told>) => void (told = to);
export const rpc = async (client: string | null, fn: string, args: Record<string, unknown>) => {
  const types = await (arrays ??= readArrays());
  sets ??= good("SELECT string_agg(proname, ' ') FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proretset").then((names) => new Set(names.split(" ")));
  const asks = `public.${fn}(${Object.entries(args).map(([name, v]) => `${name} => ${arg(v, types.get(`${fn}.${name}`))}`).join(", ")})`;
  // A function that gives rows gives a list of them, as PostgREST does.
  const { value, error } = await as(client, (await sets).has(fn) ? `SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]') FROM ${asks} t` : `SELECT to_jsonb(${asks})`);
  const answer = { data: value ? JSON.parse(value) : null, error };
  told?.(fn, args, answer);
  return answer;
};
/** As much of PostgREST as the breakdown and draft tools read with. */
function clientOf(client: string) {
  const from = (table: string) => {
    let columns = "*";
    let one = false;
    let tail = "";
    const where: string[] = [];
    const calls: unknown[] = [];
    const steps: Any = {
      // `name:payload->>key` is PostgREST's way to name a value.
      select: (c: string) => (columns = c.replace(/(\w+):(\w+)->>(\w+)/g, "$2->>'$3' AS $1")),
      eq: (c: string, v: unknown) => where.push(`${c}::text = ${quoted(String(v))}`),
      in: (c: string, v: string[]) => where.push(`${c}::text IN (${v.map(quoted).join(",") || "NULL"})`),
      is: (c: string) => where.push(`${c} IS NULL`),
      lt: (c: string, v: unknown) => where.push(`${c} < ${quoted(String(v))}`),
      order: (c: string, o?: { ascending?: boolean }) => (tail = ` ORDER BY ${c}${o?.ascending === false ? " DESC" : ""}${tail}`),
      limit: (n: number) => (tail += ` LIMIT ${n}`),
      range: (a: number, b: number) => (tail += ` OFFSET ${a} LIMIT ${b - a + 1}`),
      maybeSingle: () => (one = true),
      overrideTypes: () => {},
    };
    const chain: Any = {
      then: (ok: Any, no: Any) => as(client, `SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]') FROM (SELECT ${columns} FROM public.${table}${where.length ? ` WHERE ${where.join(" AND ")}` : ""}${tail}) t`)
        .then(({ value, error }) => ({ data: error ? null : one ? (JSON.parse(value)[0] ?? null) : JSON.parse(value), error }))
        .then((answer) => (told?.(`from ${table}`, calls, answer), answer)).then(ok, no),
    };
    for (const [name, take] of Object.entries(steps)) chain[name] = (...args: unknown[]) => (calls.push([name, ...args]), (take as Any)(...args), chain);
    return chain;
  };
  return { from, rpc: (fn: string, args: Record<string, unknown> = {}) => rpc(client, fn, args) } as Any;
}
export async function call(client: string, name: string, args: Any) {
  const handler = createMcpHandler(() => buildServer(clientOf(client), { id: person, email: "re10@example.com", scopes: null } as Any, () => Date.now()));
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
export const done = async (client: string, name: string, args: Any) => {
  const answer = await call(client, name, args);
  if (answer.error) throw new Error(`${name}: ${answer.text.slice(0, 2500)}`);
  return answer.out;
};

/** Undoes whatever is open, and closes psql. */
export async function stop() {
  await stdin.write(new TextEncoder().encode("ROLLBACK;\n\\q\n"));
  await psql.status;
}
