// RE-14 Part 4: runs supabase/functions/mcp/making.story.ts through the real connector and the real SQL, and keeps what the database answered,
// so that supabase/functions/mcp/making.test.ts can run it with no database. On a local database only, from the repository root:
//
//   supabase/tests/local/replay.sh re14
//   (cd supabase/functions/mcp && deno run -A --no-check --no-lock --node-modules-dir=none --import-map deno.json ../../tests/local/re14-record.ts re14)
//
// One transaction, rolled back.
import { tell } from "../../functions/mcp/making.story.ts";
import { call, good, must, rpc, say, stop, tap, USER } from "./connector.ts";

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const ROOT = new URL("../../../", import.meta.url).pathname;
const { build_id, rows } = JSON.parse(Deno.readTextFileSync(`${ROOT}e2e/connector/fixtures/from-output/invoice-tool/recorded.json`)) as Any;
const BUILDER = "14000000-0000-4000-8000-000000000011";
const quoted = (value: unknown) => `'${JSON.stringify(value).replaceAll("'", "''")}'`;

/** Every answer once, and which of them each question got. */
const answers: string[] = [];
const asked: [string, unknown, number][] = [];
const keep = (what: string, args: unknown, answer: unknown) => {
  const text = JSON.stringify(answer);
  const at = answers.includes(text) ? answers.indexOf(text) : answers.push(text) - 1;
  asked.push([what, args, at]);
};

let code = 0;
try {
  await good(`BEGIN; INSERT INTO auth.users (id, email, invited_at) VALUES ('${USER}', 're14a@example.com', now()), ('${BUILDER}', 're14b@example.com', now()) ON CONFLICT DO NOTHING;
    INSERT INTO public.profiles (id, username) VALUES ('${USER}', 're14_a'), ('${BUILDER}', 'amara') ON CONFLICT (id) DO UPDATE SET username = excluded.username;
    INSERT INTO public.connector_permissions (user_id, client_id, drafts_write, sources_read) VALUES ('${USER}', 'claude-code', true, true), ('${USER}', 'claude', true, true), ('${USER}', 'cursor', true, false) ON CONFLICT DO NOTHING`);
  for (const [table, list] of [["builds", rows.builds], ["build_nodes", rows.build_nodes]] as const) {
    for (const row of [...list].sort((a: Any, b: Any) => Number(Boolean(a.parent_id)) - Number(Boolean(b.parent_id)))) {
      const own = table === "builds" ? { ...row, creator_id: BUILDER, status: "published", published_at: "2026-12-18T14:31:00Z" } : row;
      await good(`INSERT INTO public.${table} (${Object.keys(own).join(", ")}) SELECT ${Object.keys(own).join(", ")} FROM jsonb_populate_record(NULL::public.${table}, ${quoted(own)})`);
    }
  }
  tap((what, args, answer) => keep(what, args, answer));
  await tell({
    call, must,
    page: async (fn, args) => {
      const { data, error } = await rpc(null, fn, args);
      if (error) throw new Error(JSON.stringify(error));
      return data;
    },
    sql: good,
    invoice: { build: build_id, nodes: rows.build_nodes },
  });
  await good("ROLLBACK");
  // The same ids and times each time, so a change in the file is a change in what was done.
  const ids = new Map<string, string>();
  const settled = JSON.stringify({ answers: answers.map((text) => JSON.parse(text)), asked })
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, (id) => /^(00|10|14|a0)0{6}-/.test(id) ? id : ids.get(id) ?? (ids.set(id, `15000000-0000-4000-8000-${String(ids.size).padStart(12, "0")}`), ids.get(id)!))
    .replace(/"20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(\+00:00|Z)"/g, '"2026-12-18T14:31:00Z"');
  Deno.writeTextFileSync(`${ROOT}supabase/tests/re14-recorded.json`, `${settled}\n`);
  say(`\nrecorded: ${asked.length} questions, ${answers.length} answers`);
} catch (error) {
  say(`FAIL ${error instanceof Error ? error.stack : error}`);
  code = 1;
}
await stop();
Deno.exit(code);
