// =============================================================================
// MC-01 — who may knock at /connect
// =============================================================================
// Three checks the gate in index.ts does not make on its own, kept here so they
// can be tested without a network.
//
// ORIGIN (MCP transport, a MUST). A request that carries an Origin must carry
// one on the site's own list (_shared/origins.ts, the same list every other
// function reads); anything else, `null` included, is a 403 before the token is
// looked at. A request with no Origin is not from a browser page and goes on to
// authentication like any other. The discovery address is public metadata, open
// to every origin, and is not checked. Origin is no proof of who is calling: a
// script can send any Origin it likes. It only stops another website's page
// driving a signed-in browser at this endpoint.
//
// CORS. One answer for every route but discovery: the methods, the headers the
// 2026-07-28 spec needs (Mcp-Method, Mcp-Name, MCP-Protocol-Version), and an
// Allow-Origin that is the caller's own origin when it is on the list, never *.
//
// THE TOKEN. @supabase/server has verified the signature and expiry, and, with
// the options index.ts now passes, the issuer and the audience ("authenticated",
// which an ID token does not carry). What is left is read from the verified
// claims and nothing else:
//   - the role is "authenticated";
//   - there is a client_id: this endpoint is for a connected tool, and a
//     browser session (no client_id) is sent to the connector's own sign-in;
//   - the builder has not revoked this tool since the token was issued
//     (public.connector_blocked(), Part 2). Until that migration is applied the
//     function is missing and nobody is blocked; any other failure refuses.
// =============================================================================

import { isAllowedOrigin } from "../_shared/origins.ts";
import { clientIdOfClaims } from "../_shared/connectorToken.ts";
import { MCP_CORS_ALLOW_HEADERS, MCP_CORS_EXPOSE_HEADERS, MCP_CORS_METHODS } from "./constants.ts";

/** The discovery address, answered by withOAuthProtectedResource for anyone. */
export function isDiscovery(req: Request): boolean {
  return new URL(req.url).pathname.endsWith("/oauth-protected-resource");
}

/** A 403 for a present Origin that is not the site's; null when the request may go on. */
export function originRefusal(req: Request): Response | null {
  const origin = req.headers.get("origin");
  if (origin === null) return null;
  if (origin !== "null" && isAllowedOrigin(origin)) return null;
  return Response.json({ error: "origin not allowed" }, { status: 403, headers: { vary: "Origin" } });
}

export function corsHeaders(req: Request): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": MCP_CORS_METHODS,
    "Access-Control-Allow-Headers": MCP_CORS_ALLOW_HEADERS,
    "Access-Control-Expose-Headers": MCP_CORS_EXPOSE_HEADERS,
    "Vary": "Origin",
  };
  const origin = req.headers.get("origin");
  if (origin !== null && isAllowedOrigin(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

/** The same response with this endpoint's CORS headers on it. */
export function withCors(req: Request, res: Response): Response {
  const headers = new Headers(res.headers);
  headers.delete("Access-Control-Allow-Origin");
  for (const [name, value] of Object.entries(corsHeaders(req))) headers.set(name, value);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

/** The issuer every token here must name: the project's own auth server. */
export function tokenIssuer(env: (name: string) => string | undefined): string | null {
  const explicit = env("MCP_TOKEN_ISSUER")?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const url = env("SUPABASE_URL")?.trim();
  return url ? `${url.replace(/\/+$/, "")}/auth/v1` : null;
}

/** What the database says about a revoked tool; only `rpc` is used. */
export interface BlockReader {
  rpc(fn: "connector_blocked"): PromiseLike<{ data: unknown; error: { code?: string; status?: number } | null }>;
}

export type Admission =
  | { ok: true; clientId: string }
  | { ok: false; status: 401 | 503; error: string };

/** PostgREST's answer for a function that is not in the schema: the Part 2 migration is not applied. */
function isMissingFunction(error: { code?: string; status?: number }): boolean {
  return error.code === "PGRST202" || error.code === "42883" || error.status === 404;
}

/** The checks on an already verified token's claims. Never reads a header or the body. */
export async function admitConnector(claims: unknown, db: BlockReader): Promise<Admission> {
  const role = claims && typeof claims === "object" ? (claims as Record<string, unknown>).role : undefined;
  if (role !== "authenticated") return { ok: false, status: 401, error: "not a signed-in builder" };

  const clientId = clientIdOfClaims(claims);
  if (!clientId) {
    return { ok: false, status: 401, error: "this endpoint takes a token from the connector's own sign-in" };
  }

  const { data, error } = await db.rpc("connector_blocked");
  if (error) {
    if (isMissingFunction(error)) return { ok: true, clientId };
    // Sizes, counts, states and ids only: the code, never the message.
    console.error("connect: block check failed", error.code ?? "unknown");
    return { ok: false, status: 503, error: "the connection could not be checked; try again" };
  }
  if (data === true) return { ok: false, status: 401, error: "this connection was revoked; connect the tool again" };
  return { ok: true, clientId };
}
