// A scan for keys and tokens in text a person is about to share (CS-07 outputs; CS-12 posting shares it).
//
// Leans towards catching: a missed key is not recoverable, a false alarm is one more look. It reports a KIND, never the value or any
// part of it, so a finding can be shown and logged without handing the secret on. Pure: text in, kinds out. FX-03: what counts as a
// secret is `supabase/functions/_shared/secrets/kinds.ts`, the one list the server's redactor reads too; this adds the masked preview.

import { findSecretSpans, SECRET_KINDS, secretKindLabel } from "../../../supabase/functions/_shared/secrets/kinds.ts";

export interface SecretFinding {
  /** What it looks like, in words that fit "This looks like …": "a Stripe key", "a private key". */
  kind: string;
}

export interface LocatedSecret extends SecretFinding {
  /** Masked: the start of a provider prefix, an ellipsis and the last four characters ("nfp_…4f2a"). A line keeps its name ("NETLIFY_AUTH_TOKEN=nfp_…4f2a"). */
  preview: string;
  start: number;
  end: number;
}

/** "nfp_1234…" to "nfp_…4f2a": up to the first separator, then the last four. Short values show only the ellipsis and their last two. */
function maskValue(value: string): string {
  const prefix = /^[A-Za-z0-9]{2,8}[-_]/.exec(value)?.[0] ?? "";
  const tail = value.length >= 12 ? value.slice(-4) : value.slice(-2);
  return `${prefix}…${tail}`;
}

/** A private key's preview is its header alone. Joined here so this file holds no line a scanner would flag. */
const PEM_PREVIEW = ["-----BEGIN", "PRIVATE KEY-----"].join(" ");

/** The setting a value is assigned to, just before it on its line: `NETLIFY_AUTH_TOKEN=`, `"api_key": "`. */
const NAME_BEFORE = /([A-Za-z0-9_-]*(?:secret|token|password|passwd|pwd|api[_-]?key|private[_-]?key)[A-Za-z0-9_-]*)["']?\s*([=:])\s*["']?$/i;

function previewOf(kind: string, text: string, start: number, end: number): string {
  if (kind === "private_key_block") return PEM_PREVIEW;
  const match = text.slice(start, end);
  const url = /^([a-z][a-z0-9+.-]*:\/\/)[^\s/:@]+:[^\s@]+@([^/?#]*)/i.exec(match);
  if (url) return `${url[1]}…@${url[2]}`;
  const lineStart = text.lastIndexOf("\n", start - 1) + 1;
  const name = NAME_BEFORE.exec(text.slice(lineStart, start));
  return name ? `${name[1]}${name[2]}${maskValue(match)}` : maskValue(match);
}

/**
 * Every secret in the text with where it is and a masked preview, in the order they appear. Where two overlap one is reported (a key
 * on a `NAME_TOKEN=` line once, as the key, with the line's name in its preview). A private key's whole PEM block is the span, so its
 * body is never shown.
 */
export function locateSecrets(text: string): LocatedSecret[] {
  return findSecretSpans(text).map(({ kind, start, end }) => ({ kind: secretKindLabel(kind), preview: previewOf(kind, text, start, end), start, end }));
}

/** The kinds of secret in the text, each once, in the shared list's order. Empty when it finds none. */
export function scanForSecrets(text: string): SecretFinding[] {
  const found = new Set(findSecretSpans(text).map((span) => span.kind));
  return SECRET_KINDS.filter((kind) => found.has(kind.id)).map((kind) => ({ kind: kind.label }));
}

/** Files read as text for the scan: by type, or by a name that says it is text. Pictures and video are not read. */
export const isReadableAsText = (file: Pick<File, "name" | "type" | "size">): boolean =>
  file.size <= 2 * 1024 * 1024 && (file.type.startsWith("text/") || file.type === "application/json" || /\.(txt|md|json|log|csv|env|ya?ml|toml|ini|js|ts|tsx|jsx|py|sh|sql|html|css)$/i.test(file.name));

/** The text with every secret in it replaced by "[removed]". Text with none comes back as it is. */
export function redactSecrets(text: string): string {
  let out = "";
  let from = 0;
  for (const { start, end } of [...findSecretSpans(text)].sort((a, b) => a.start - b.start)) {
    if (start < from) continue;
    out += `${text.slice(from, start)}[removed]`;
    from = end;
  }
  return from === 0 ? text : out + text.slice(from);
}
