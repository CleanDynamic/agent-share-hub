// =============================================================================
// Credential values out of decoded JSON (MC-12, TR-07)
// =============================================================================
// On its own so the app can clean a workflow file the builder adds by hand
// (../../format/workflow.ts, src/lib/build/workflowFile.ts) without the session
// readers. A value is removed by its key's name, by a header pair's name, and by
// the secret patterns every send is checked against.
//
// PURE. No I/O.
// =============================================================================

import { redactSecrets } from "../../redact/index.ts";

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);

/** What a removed value is replaced with: the same marker every redaction leaves. */
export const removedMarker = (kind: string): string => `[REDACTED:${kind}]`;

/** A key whose value is a credential, read without case, hyphens or underscores. */
const SECRET_KEY = /(apikey|accesskey|secretkey|token|secret|password|passwd|bearer|authorization|privatekey|cookie|signature)$/;
/** A header or query pair whose name says its value is a credential. */
const AUTH_HEADER = /^(authorization|proxyauthorization|cookie|setcookie|xapikey|apikey|xauthtoken|xaccesstoken)$/;

const norm = (key: string): string => key.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Removed here once already: counted again as what it was, never as a second value. */
const REMOVED_HERE = /^\[REDACTED:(credential_value|authentication_header)\]$/;

/** An expression that only names where a value comes from (`={{ $env.API_KEY }}`) holds no value. */
const isReference = (value: string): boolean => /^=\s*\{\{[\s\S]*\}\}\s*$/.test(value) && redactSecrets(value).findings.length === 0;

export interface Scrubbed<T> {
  value: T;
  /** Removed, by kind: `credential_value`, `authentication_header`, or a secret pattern's kind. */
  findings: Map<string, number>;
  /** Where values were removed by name: the key or header that held them, per top-level item. */
  removed: { path: string[]; name: string; kind: string }[];
}

/**
 * Removes credential values from decoded JSON. Keys, numbers, booleans and the
 * shape are kept, so the file still imports; every removed value becomes the
 * redaction marker and is counted, as is every marker the send's own
 * redaction left before the reader ran.
 */
export function scrubCredentials<T>(value: T): Scrubbed<T> {
  const findings = new Map<string, number>();
  const removed: Scrubbed<T>["removed"] = [];
  const count = (kind: string, n = 1) => findings.set(kind, (findings.get(kind) ?? 0) + n);

  const walk = (v: unknown, key: string | null, path: string[]): unknown => {
    if (typeof v === "string") {
      // Removed already, by the send's own redaction before any reader ran: still removed from this piece.
      for (const m of v.matchAll(/\[REDACTED:([a-z_]+)\]/g)) count(m[1]);
      if (key !== null && v.trim() !== "" && !REMOVED_HERE.test(v) && SECRET_KEY.test(norm(key)) && !isReference(v)) {
        count("credential_value");
        removed.push({ path, name: key, kind: "credential_value" });
        return removedMarker("credential_value");
      }
      const r = redactSecrets(v);
      for (const f of r.findings) count(f.kind, f.count);
      return r.text;
    }
    if (Array.isArray(v)) return v.map((item, i) => walk(item, null, [...path, String(i)]));
    if (isRec(v)) {
      // A header or query pair: { name: "Authorization", value: "Bearer …" }.
      const pairName = typeof v.name === "string" ? v.name : typeof v.key === "string" ? v.key : null;
      const pairIsAuth = pairName !== null && (AUTH_HEADER.test(norm(pairName)) || SECRET_KEY.test(norm(pairName)));
      const out: Rec = {};
      for (const [k, item] of Object.entries(v)) {
        if (pairIsAuth && k === "value" && typeof item === "string" && item.trim() !== "" && !REMOVED_HERE.test(item) && !isReference(item)) {
          const kind = AUTH_HEADER.test(norm(pairName as string)) ? "authentication_header" : "credential_value";
          count(kind);
          removed.push({ path, name: pairName as string, kind });
          out[k] = removedMarker(kind);
        } else out[k] = walk(item, k, [...path, k]);
      }
      return out;
    }
    return v;
  };
  return { value: walk(value, null, []) as T, findings, removed };
}
