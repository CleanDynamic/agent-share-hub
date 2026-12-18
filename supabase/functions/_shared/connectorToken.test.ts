// MC-01. connectorToken.ts reads `client_id` from an already verified token.
//   deno test supabase/functions/_shared/connectorToken.test.ts

import { assertEquals } from "jsr:@std/assert@^1.0.0";
import { clientIdOfClaims, isConnectorToken, payloadOfToken } from "./connectorToken.ts";

function b64url(value: unknown): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function token(payload: Record<string, unknown>): string {
  return `${b64url({ alg: "ES256", kid: "k1", typ: "JWT" })}.${b64url(payload)}.c2lnbmF0dXJl`;
}

const BASE = { sub: "3f6c1e02-9b1a-4f7d-8d02-1c2f5a9e77b4", aud: "authenticated", role: "authenticated" };

Deno.test("a connector token, with client_id, is a connector's", () => {
  assertEquals(isConnectorToken(token({ ...BASE, client_id: "9a2b6c1d-claude" })), true);
});

Deno.test("a browser session, with no client_id, is not", () => {
  assertEquals(isConnectorToken(token(BASE)), false);
});

Deno.test("an empty or non-string client_id is no client id", () => {
  assertEquals(isConnectorToken(token({ ...BASE, client_id: "" })), false);
  assertEquals(isConnectorToken(token({ ...BASE, client_id: "  " })), false);
  assertEquals(isConnectorToken(token({ ...BASE, client_id: 42 })), false);
  assertEquals(clientIdOfClaims(null), null);
  assertEquals(clientIdOfClaims("client_id"), null);
});

Deno.test("anything that is not a compact JWS has no payload", () => {
  assertEquals(payloadOfToken("not-a-jwt"), null);
  assertEquals(payloadOfToken("a.b"), null);
  assertEquals(payloadOfToken("a.!!!.c"), null);
  assertEquals(payloadOfToken(`a.${b64url([1, 2])}.c`), null);
  assertEquals(isConnectorToken("not-a-jwt"), false);
});

Deno.test("a base64url payload with - and _ decodes", () => {
  const payload = { ...BASE, client_id: "id>>>???" };
  assertEquals(payloadOfToken(token(payload))?.client_id, "id>>>???");
});
