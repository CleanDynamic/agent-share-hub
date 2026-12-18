// MC-01. Is this token a connected tool's? Pure TypeScript with no imports, so Deno and Vitest both load it.
//
// A token the OAuth server issues to a connected tool (Claude, ChatGPT, Cursor ...) carries `client_id`; the site's
// own browser session carries none. The database reads the same claim in public.is_connector().
//
// THIS DOES NOT VERIFY ANYTHING. It reads a claim out of a token that something else has already verified: the auth
// service (`auth.getUser(token)` in caller.ts) or the JWKS check in @supabase/server (mcp). Never call it on a token
// that has not been verified, and never read a client id from a header or the request body.

/** The verified payload's `client_id`, or null when there is none. */
export function clientIdOfClaims(claims: unknown): string | null {
  if (!claims || typeof claims !== "object") return null;
  const value = (claims as Record<string, unknown>).client_id;
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

/** The payload of a compact JWS, decoded but NOT verified; null when it is not one. */
export function payloadOfToken(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const json = new TextDecoder().decode(Uint8Array.from(atob(padded), (c) => c.charCodeAt(0)));
    const payload = JSON.parse(json);
    return payload && typeof payload === "object" && !Array.isArray(payload) ? payload : null;
  } catch {
    return null;
  }
}

/** True when an already verified token was issued to a connected tool. */
export function isConnectorToken(verifiedToken: string): boolean {
  return clientIdOfClaims(payloadOfToken(verifiedToken)) !== null;
}
