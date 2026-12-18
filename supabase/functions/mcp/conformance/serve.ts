// =============================================================================
// buildgallery — mcp conformance harness (MC-03)
// =============================================================================
// The official conformance framework drives a running server by URL. The live
// endpoint needs a person's OAuth token, so this serves the connector as the
// gate hands it on: the Origin check (connect.ts), then serveCaller with a
// signed-in caller, over a client that answers every query with nothing. The
// protocol handling, the tools, the prompt and the resource are the real ones.
//
// Never deployed: Lovable bundles a function from its own index.ts, and this
// file is not imported by it. Run with:
//
//   SUPABASE_URL=https://zybdotagjwektucfdkri.supabase.co SUPABASE_ANON_KEY=test \
//   SUPABASE_PUBLISHABLE_KEY=sb_publishable_test \
//   deno run --allow-net --allow-env --allow-read \
//     --config supabase/functions/mcp/deno.json supabase/functions/mcp/conformance/serve.ts 3917
//
//   npx @modelcontextprotocol/conformance@0.2.0 server --url http://localhost:3917/mcp \
//     --spec-version 2025-11-25 --expected-failures supabase/functions/mcp/conformance/expected-failures.yml
//   (and again with --spec-version 2026-07-28)
// =============================================================================

import { serveCaller } from "../index.ts";
import type { CallerClient } from "../index.ts";
import { originRefusal, withCors } from "../connect.ts";
import { createMonitor } from "../monitor.ts";

/** Every query, storage call and rpc answers { data: null, error: null }. */
function nothing(): CallerClient {
  const answer = { data: null, error: null, count: 0 };
  const chain: ProxyHandler<() => unknown> = {
    get(_target, key) {
      if (key === "then") return (resolve: (v: unknown) => unknown) => Promise.resolve(answer).then(resolve);
      return new Proxy(() => {}, chain);
    },
    apply() {
      return new Proxy(() => {}, chain);
    },
  };
  return new Proxy(() => {}, chain) as unknown as CallerClient;
}

const port = Number(Deno.args[0] ?? 3917);
const caller = { id: "00000000-0000-4000-8000-000000000001", email: null };
const monitor = createMonitor({ env: { dsn: null, region: null, execution_id: null, deployment_id: null }, log: () => {} });

Deno.serve({ port, hostname: "127.0.0.1" }, async (req) => {
  const refused = originRefusal(req);
  if (refused) return refused;
  if (req.method === "OPTIONS") return withCors(req, new Response(null, { status: 204 }));
  return withCors(req, await serveCaller(req, nothing(), caller, monitor));
});
