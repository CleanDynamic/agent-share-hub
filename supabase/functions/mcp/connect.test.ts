// =============================================================================
// MC-01 — /connect, with real tokens
// =============================================================================
// Run with the same command as index.test.ts:
//   SUPABASE_FUNCTION_SLUG=mcp \
//   SUPABASE_URL=https://zybdotagjwektucfdkri.supabase.co \
//   SUPABASE_ANON_KEY=test SUPABASE_PUBLISHABLE_KEY=sb_publishable_test \
//   deno test --config supabase/functions/mcp/deno.json \
//     --allow-net --allow-env --allow-read supabase/functions/mcp/
//
// Every token here is a real ES256 JWT, signed with a key made for the run and
// handed to the real middleware as SUPABASE_JWKS, so "the signature, issuer,
// audience and expiry are checked" is tested through @supabase/server itself.
// The database is a local stand-in on 127.0.0.1 that answers only
// rpc/connector_blocked, so nothing reaches the real project. Each test puts
// the environment back as it found it.
//
// The principals: no token, a browser session (no client_id), a connector
// token, another builder's connector, a revoked connector, an ID token, a
// token for another project, an expired one, and a forged one.
// =============================================================================

import { assert, assertEquals } from "jsr:@std/assert@^1.0.0";
import door from "./index.ts";
import { admitConnector, corsHeaders, originRefusal, tokenIssuer } from "./connect.ts";
import { MCP_CORS_ALLOW_HEADERS } from "./constants.ts";

const PROJECT = "https://zybdotagjwektucfdkri.supabase.co";
const ENDPOINT = `${PROJECT}/functions/v1/mcp`;
const ISSUER = `${PROJECT}/auth/v1`;
const SITE = "https://openbuilds.ai";
const USER_A = "3f6c1e02-9b1a-4f7d-8d02-1c2f5a9e77b4";
const USER_B = "7b2d9e41-0c3a-4e8f-a1b2-c3d4e5f60718";
const CLAUDE = "c1a0de00-0000-4000-8000-00000000c1de";

// -----------------------------------------------------------------------------
// Real tokens
// -----------------------------------------------------------------------------

function b64url(bytes: Uint8Array | string): string {
  const raw = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
  let text = "";
  for (const b of raw) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const KID = "mc01-test-key";
const keys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const otherKeys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const publicJwk = { ...(await crypto.subtle.exportKey("jwk", keys.publicKey)), kid: KID, alg: "ES256", use: "sig" };
const JWKS = JSON.stringify({ keys: [publicJwk] });

async function sign(payload: Record<string, unknown>, key: CryptoKey = keys.privateKey): Promise<string> {
  const head = b64url(JSON.stringify({ alg: "ES256", kid: KID, typ: "JWT" }));
  const body = b64url(JSON.stringify(payload));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${b64url(new Uint8Array(sig))}`;
}

const now = () => Math.floor(Date.now() / 1000);

function claims(sub: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    iss: ISSUER,
    aud: "authenticated",
    sub,
    role: "authenticated",
    email: "builder@example.com",
    aal: "aal1",
    session_id: crypto.randomUUID(),
    iat: now() - 60,
    exp: now() + 3600,
    ...extra,
  };
}

const browserToken = (sub = USER_A) => sign(claims(sub));
const connectorToken = (sub = USER_A, extra: Record<string, unknown> = {}) =>
  sign(claims(sub, { client_id: CLAUDE, ...extra }));

// -----------------------------------------------------------------------------
// A stand-in database that answers rpc/connector_blocked only
// -----------------------------------------------------------------------------

type BlockAnswer = { status: number; body: unknown };
let blockAnswer: BlockAnswer = { status: 200, body: false };
const blockCalls: { authorization: string | null }[] = [];

const db = Deno.serve({ hostname: "127.0.0.1", port: 0, onListen() {} }, (req) => {
  const path = new URL(req.url).pathname;
  if (req.method === "POST" && path === "/rest/v1/rpc/connector_blocked") {
    blockCalls.push({ authorization: req.headers.get("authorization") });
    return Response.json(blockAnswer.body, { status: blockAnswer.status });
  }
  return Response.json({ code: "PGRST000", message: "not in the stand-in" }, { status: 500 });
});
const DB_URL = `http://127.0.0.1:${(db.addr as Deno.NetAddr).port}`;

async function withEnv<T>(fn: () => Promise<T>): Promise<T> {
  const saved = new Map<string, string | undefined>();
  const set = (name: string, value: string) => {
    saved.set(name, Deno.env.get(name));
    Deno.env.set(name, value);
  };
  // The issuer was fixed when index.ts loaded (from the run's SUPABASE_URL, the project); the database calls follow
  // SUPABASE_URL per request, so pointing it at the stand-in keeps every query here.
  set("SUPABASE_JWKS", JWKS);
  set("SUPABASE_URL", DB_URL);
  try {
    return await fn();
  } finally {
    for (const [name, value] of saved) value === undefined ? Deno.env.delete(name) : Deno.env.set(name, value);
  }
}

function rpc(token?: string, headers: Record<string, string> = {}): Request {
  const h: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    "mcp-protocol-version": "2025-11-25",
    ...headers,
  };
  if (token) h.authorization = `Bearer ${token}`;
  return new Request(ENDPOINT, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
  });
}

async function call(token?: string, headers: Record<string, string> = {}): Promise<Response> {
  return await withEnv(() => door.fetch(rpc(token, headers)));
}

const opts = { sanitizeOps: false, sanitizeResources: false };

// -----------------------------------------------------------------------------
// The principal matrix at /connect
// -----------------------------------------------------------------------------

Deno.test({ name: "MC-01: anonymous is refused, and told where to sign in", ...opts, fn: async () => {
  const res = await call();
  await res.body?.cancel();
  assertEquals(res.status, 401);
  assert(res.headers.get("www-authenticate")?.includes("resource_metadata="));
} });

Deno.test({ name: "MC-01: builder A's connector token is let in, and the block list is asked with that token", ...opts, fn: async () => {
  blockAnswer = { status: 200, body: false };
  blockCalls.length = 0;
  const token = await connectorToken();
  const res = await call(token);
  const text = await res.text();
  assertEquals(res.status, 200, text);
  assert(text.includes("openbuilds_whoami"));
  assertEquals(blockCalls.length, 1);
  assertEquals(blockCalls[0].authorization, `Bearer ${token}`);
} });

Deno.test({ name: "MC-01: builder B's connector token is let in as B (ownership is the database's, per token)", ...opts, fn: async () => {
  blockAnswer = { status: 200, body: false };
  const res = await call(await connectorToken(USER_B));
  await res.body?.cancel();
  assertEquals(res.status, 200);
} });

Deno.test({ name: "MC-01: builder A's browser session (no client_id) is refused at /connect", ...opts, fn: async () => {
  blockCalls.length = 0;
  const res = await call(await browserToken());
  const body = await res.json();
  assertEquals(res.status, 401);
  assertEquals(body.error, "this endpoint takes a token from the connector's own sign-in");
  assertEquals(blockCalls.length, 0);
} });

Deno.test({ name: "MC-01: a revoked connector is refused before its token expires", ...opts, fn: async () => {
  blockAnswer = { status: 200, body: true };
  const res = await call(await connectorToken());
  const body = await res.json();
  assertEquals(res.status, 401);
  assertEquals(body.error, "this connection was revoked; connect the tool again");
  blockAnswer = { status: 200, body: false };
} });

Deno.test({ name: "MC-01: until the block list is applied nobody is blocked; any other failure refuses", ...opts, fn: async () => {
  blockAnswer = { status: 404, body: { code: "PGRST202", message: "Could not find the function" } };
  let res = await call(await connectorToken());
  await res.body?.cancel();
  assertEquals(res.status, 200);

  blockAnswer = { status: 500, body: { code: "XX000", message: "secret internal detail" } };
  res = await call(await connectorToken());
  const text = await res.text();
  assertEquals(res.status, 503);
  assert(!text.includes("secret internal detail"));
  blockAnswer = { status: 200, body: false };
} });

Deno.test({ name: "MC-01: an ID token (aud is the client) is refused", ...opts, fn: async () => {
  // Given the access token's role and client_id too, so only the audience can refuse it.
  const idToken = await sign(claims(USER_A, { aud: CLAUDE, client_id: CLAUDE, auth_time: now() - 60 }));
  const res = await call(idToken);
  await res.body?.cancel();
  assertEquals(res.status, 401);
  assertEquals(res.headers.get("x-supabase-server-error"), "INVALID_JWT");
} });

Deno.test({ name: "MC-01: a token from another issuer is refused", ...opts, fn: async () => {
  const res = await call(await connectorToken(USER_A, { iss: "https://another-project.supabase.co/auth/v1" }));
  await res.body?.cancel();
  assertEquals(res.status, 401);
} });

Deno.test({ name: "MC-01: an expired connector token is refused", ...opts, fn: async () => {
  const res = await call(await connectorToken(USER_A, { iat: now() - 7200, exp: now() - 3600 }));
  await res.body?.cancel();
  assertEquals(res.status, 401);
} });

Deno.test({ name: "MC-01: a token signed with another key is refused", ...opts, fn: async () => {
  const forged = await sign(claims(USER_A, { client_id: CLAUDE }), otherKeys.privateKey);
  const res = await call(forged);
  await res.body?.cancel();
  assertEquals(res.status, 401);
} });

Deno.test({ name: "MC-01: a token with the wrong role is refused", ...opts, fn: async () => {
  const res = await call(await connectorToken(USER_A, { role: "anon" }));
  await res.body?.cancel();
  assertEquals(res.status, 401);
} });

// -----------------------------------------------------------------------------
// Origin and CORS
// -----------------------------------------------------------------------------

Deno.test({ name: "MC-01: a present Origin that is not the site's is a 403, before the token is read", ...opts, fn: async () => {
  blockCalls.length = 0;
  const res = await call(await connectorToken(), { origin: "https://evil.example" });
  await res.body?.cancel();
  assertEquals(res.status, 403);
  assertEquals(res.headers.get("access-control-allow-origin"), null);
  assertEquals(blockCalls.length, 0);
} });

Deno.test({ name: "MC-01: Origin null is refused", ...opts, fn: async () => {
  const res = await call(await connectorToken(), { origin: "null" });
  await res.body?.cancel();
  assertEquals(res.status, 403);
} });

Deno.test({ name: "MC-01: the site's own Origin goes through and is named, never *", ...opts, fn: async () => {
  const res = await call(await connectorToken(), { origin: SITE });
  await res.body?.cancel();
  assertEquals(res.status, 200);
  assertEquals(res.headers.get("access-control-allow-origin"), SITE);
} });

Deno.test({ name: "MC-01: no Origin is fine once authenticated, and still needs a token", ...opts, fn: async () => {
  let res = await call(await connectorToken());
  await res.body?.cancel();
  assertEquals(res.status, 200);
  res = await call(undefined);
  await res.body?.cancel();
  assertEquals(res.status, 401);
} });

Deno.test({ name: "MC-01: the preflight allows Mcp-Method, Mcp-Name and MCP-Protocol-Version", ...opts, fn: async () => {
  const res = await withEnv(() =>
    door.fetch(new Request(ENDPOINT, { method: "OPTIONS", headers: { origin: SITE, "access-control-request-method": "POST" } }))
  );
  assertEquals(res.status, 204);
  const allowed = (res.headers.get("access-control-allow-headers") ?? "").split(",").map((h) => h.trim());
  for (const header of ["mcp-method", "mcp-name", "mcp-protocol-version", "authorization"]) assert(allowed.includes(header), header);
  assertEquals(res.headers.get("access-control-allow-origin"), SITE);
  assertEquals(MCP_CORS_ALLOW_HEADERS.includes("mcp-method"), true);
} });

Deno.test({ name: "MC-01: a preflight from another origin is refused", ...opts, fn: async () => {
  const res = await withEnv(() =>
    door.fetch(new Request(ENDPOINT, { method: "OPTIONS", headers: { origin: "https://evil.example" } }))
  );
  await res.body?.cancel();
  assertEquals(res.status, 403);
} });

Deno.test({ name: "MC-01: discovery still answers any origin without a token", ...opts, fn: async () => {
  const res = await withEnv(() =>
    door.fetch(new Request(`${ENDPOINT}/.well-known/oauth-protected-resource`, { headers: { origin: "https://evil.example" } }))
  );
  await res.body?.cancel();
  assertEquals(res.status, 200);
} });

// -----------------------------------------------------------------------------
// The pieces, without a network
// -----------------------------------------------------------------------------

Deno.test("MC-01: originRefusal and corsHeaders read only the site's list", () => {
  assertEquals(originRefusal(new Request(ENDPOINT)), null);
  assertEquals(originRefusal(new Request(ENDPOINT, { headers: { origin: SITE } })), null);
  assertEquals(originRefusal(new Request(ENDPOINT, { headers: { origin: "https://openbuilds.ai.evil.example" } }))?.status, 403);
  assertEquals(corsHeaders(new Request(ENDPOINT, { headers: { origin: "https://evil.example" } }))["Access-Control-Allow-Origin"], undefined);
});

Deno.test("MC-01: the issuer is the project's auth server unless set outright", () => {
  const env = (values: Record<string, string>) => (name: string) => values[name];
  assertEquals(tokenIssuer(env({ SUPABASE_URL: `${PROJECT}/` })), ISSUER);
  assertEquals(tokenIssuer(env({ SUPABASE_URL: PROJECT, MCP_TOKEN_ISSUER: "https://auth.openbuilds.ai/auth/v1/" })), "https://auth.openbuilds.ai/auth/v1");
  assertEquals(tokenIssuer(env({})), null);
});

Deno.test("MC-01: admitConnector reads only the verified claims", async () => {
  const notBlocked = { rpc: () => Promise.resolve({ data: false, error: null }) };
  assertEquals((await admitConnector({ role: "authenticated", client_id: CLAUDE }, notBlocked)).ok, true);
  assertEquals((await admitConnector({ role: "authenticated" }, notBlocked)).ok, false);
  assertEquals((await admitConnector({ role: "anon", client_id: CLAUDE }, notBlocked)).ok, false);
  assertEquals((await admitConnector(null, notBlocked)).ok, false);
});


// -----------------------------------------------------------------------------
// MC-09: a token with no scopes, once MCP_REQUIRE_SCOPES is set
// -----------------------------------------------------------------------------

/** The same request as `rpc`, calling a tool. */
function toolCall(token: string, name: string): Request {
  return new Request(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-11-25", authorization: `Bearer ${token}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: {} } }),
  });
}

async function requiring<T>(fn: () => Promise<T>): Promise<T> {
  const before = Deno.env.get("MCP_REQUIRE_SCOPES");
  Deno.env.set("MCP_REQUIRE_SCOPES", "1");
  try {
    return await fn();
  } finally {
    before === undefined ? Deno.env.delete("MCP_REQUIRE_SCOPES") : Deno.env.set("MCP_REQUIRE_SCOPES", before);
  }
}

const TOOLS = [
  "openbuilds_whoami", "openbuilds_list_drafts", "openbuilds_begin_import", "openbuilds_append_chunk", "openbuilds_finish_import",
  "openbuilds_get_import_status", "openbuilds_list_imports", "openbuilds_upload_files", "openbuilds_create_draft",
  "openbuilds_update_draft", "openbuilds_get_draft", "openbuilds_preview_draft", "openbuilds_list_my_work", "openbuilds_list_sources",
  "openbuilds_get_source", "openbuilds_group_sources", "openbuilds_get_build_format", "openbuilds_check_build",
];

Deno.test({ name: "MC-09: with MCP_REQUIRE_SCOPES, a token with no scopes is refused by every tool and asked to authorise again", ...opts, fn: async () => {
  blockAnswer = { status: 200, body: false };
  const token = await connectorToken(USER_A, { scope: "openid email" });
  for (const name of TOOLS) {
    const res = await requiring(() => withEnv(() => door.fetch(toolCall(token, name))));
    const body = await res.json();
    assertEquals(res.status, 403, name);
    const header = res.headers.get("www-authenticate") ?? "";
    assert(header.includes('error="insufficient_scope"'), `${name}: ${header}`);
    assert(header.includes('scope="sources:write drafts:write sources:read proposals:write"'), header);
    assert(header.includes("resource_metadata="), header);
    assert(String(body.error_description).includes("Connect the tool again"), name);
  }
} });

Deno.test({ name: "MC-09: the same tool reconnected with scopes works", ...opts, fn: async () => {
  blockAnswer = { status: 200, body: false };
  const token = await connectorToken(USER_A, { scope: "openid sources:write drafts:write" });
  const res = await requiring(() => withEnv(() => door.fetch(rpc(token))));
  const text = await res.text();
  assertEquals(res.status, 200, text);
  assert(text.includes("openbuilds_whoami"));
} });

Deno.test({ name: "MC-09: without MCP_REQUIRE_SCOPES a token with no scopes is let in, and its switches decide", ...opts, fn: async () => {
  blockAnswer = { status: 200, body: false };
  const res = await call(await connectorToken());
  await res.body?.cancel();
  assertEquals(res.status, 200);
} });

// Last: every test above that reaches the stand-in has run.
Deno.test({ name: "MC-01: stop the stand-in database", ...opts, fn: async () => {
  await db.shutdown();
} });
