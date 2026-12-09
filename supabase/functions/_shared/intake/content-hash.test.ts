// SW-04a: the content hash is SHA-256, checked against WebCrypto's own digest.
//   deno test supabase/functions/_shared/intake/content-hash.test.ts

import { assertEquals } from "jsr:@std/assert@^1.0.0";

import { sha256Bytes, sha256Text } from "./content-hash.ts";

const hex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");

Deno.test("SW-04a: sha256 matches WebCrypto across block edges and multibyte text", async () => {
  for (const text of ["", "abc", "x".repeat(55), "x".repeat(56), "x".repeat(64), "x".repeat(1000), "héllo\n🍳"]) {
    const bytes = new TextEncoder().encode(text);
    assertEquals(sha256Text(text), hex(await crypto.subtle.digest("SHA-256", bytes)), `length ${text.length}`);
    assertEquals(sha256Bytes(bytes), sha256Text(text));
  }
});
