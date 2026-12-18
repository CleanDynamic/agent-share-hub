// =============================================================================
// buildgallery — the one list of secret kinds (FX-03)
// =============================================================================
// Both scanners read this file. The server's redactor (_shared/redact) replaces
// what it finds with [REDACTED:<id>] and stores { kind: <id>, count } on
// import_sessions.secret_findings. The browser's scanner (src/lib/secrets/scan.ts)
// reports a kind's label and a masked preview, and blocks posting. Before FX-03
// each kept its own patterns and they disagreed; now a kind is added once, here,
// with its cases in ./cases.ts.
//
// PURE. No imports, no Deno API, no DOM API: Deno, Vite, vitest and tsc all load
// it as it is. Ids never change, because stored findings carry them; labels may.
//
// A MISS COSTS MORE THAN A FALSE POSITIVE. A redacted word is visible and
// recoverable; a leaked key is neither. So each rule leans towards catching, and
// the cases it must NOT catch (a commit hash, a UUID, a URL without credentials,
// a base64 image, a long import path, ordinary code, the public anon key) are
// tests in ./cases.ts rather than hopes.
// =============================================================================

export interface SecretSpan {
  /** A kind's id from the list below, such as `openai_key`. */
  kind: string;
  start: number;
  end: number;
}

/** One way of finding a kind: a pattern, and which part of a match is the secret. */
interface SecretRule {
  source: string;
  flags: string;
  /** Where the secret is in a match, or null to drop the match. Defaults to the whole match. */
  span?: (match: RegExpExecArray) => [number, number] | null;
}

export interface SecretKind {
  /** Stored on import_sessions.secret_findings and written into [REDACTED:<id>]. Never changes. */
  id: string;
  /** What it looks like, in words that fit "This looks like …" and "Step 2 contains …": "a Stripe key". */
  label: string;
  rules: readonly SecretRule[];
}

// -----------------------------------------------------------------------------
// Building blocks
// -----------------------------------------------------------------------------

/** Characters a key body is made of. */
const T = "[A-Za-z0-9_-]";

/** A key must not begin in the middle of another word: `task-…` is not `sk-…`. */
const NOT_MID_WORD = "(?<![A-Za-z0-9_-])";

/** Every prefix this module knows, so a continuation never starts one. */
const ANY_PREFIX = "(?:sk-|gh[pousr]_|github_pat_|AKIA|ASIA|AIza|(?:sk|rk)_(?:live|test)_|xox[abposre]-|sb_|nfp_|eyJ)";

/**
 * A key wrapped onto a second line inside a code block. One line break is
 * accepted, and only when the second line does not begin another key and
 * holds nothing after the fragment but punctuation — so `…abc\ndef",`
 * continues, while `…abc\nconst x = 1`, `…abc\nNEXT_KEY=…` and
 * `…abc\nghp_…` do not. The group is the continuation fragment.
 */
const wrap = (body: string): string =>
  `(?:\\r?\\n(?!${ANY_PREFIX})(${body}+)(?=[^A-Za-z0-9_\\-\\r\\n]*(?:\\r?\\n|$)))?`;

/**
 * `<prefix><body>` with an optional wrap. The minimum is counted across both
 * lines, because a wrapped key's first line alone can be shorter than any
 * sensible minimum.
 */
function prefixed(prefix: string, min: number, body = T): SecretRule {
  return {
    source: `${NOT_MID_WORD}(?:${prefix})(${body}+)${wrap(body)}`,
    flags: "g",
    span: (m) => (m[1].length + (m[2]?.length ?? 0) >= min ? [m.index, m.index + m[0].length] : null),
  };
}

// -----------------------------------------------------------------------------
// JWTs: the anon key is public, a service-role key is the database, the rest
// (a user's session, any other service's token) is a login token
// -----------------------------------------------------------------------------

const B64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const MAX_JWT_PAYLOAD_CHARS = 8_192;

/** base64url, by hand, so this module imports nothing and touches no global. */
function decodeBase64Url(encoded: string): string | null {
  let bits = 0;
  let acc = 0;
  let out = "";
  for (const ch of encoded) {
    if (ch === "=" || ch === "\r" || ch === "\n") continue;
    const value = B64URL.indexOf(ch);
    if (value < 0) return null;
    acc = ((acc << 6) | value) & 0xffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out += String.fromCharCode((acc >> bits) & 0xff);
    }
  }
  return out;
}

/** The JWT's role claim, or null when it has none or the payload can't be read. */
function roleOf(payload: string): string | null {
  if (payload.length > MAX_JWT_PAYLOAD_CHARS) return null;
  const decoded = decodeBase64Url(payload);
  return decoded === null ? null : (/"role"\s*:\s*"([^"]*)"/.exec(decoded)?.[1] ?? null);
}

/**
 * Header, payload and signature are base64url; the payload and signature may
 * be wrapped like any other key. Groups: 1 the header after `eyJ`, 2 the
 * payload (with any line breaks still in it), 3 the signature, 4 the wrap.
 */
const JWT = `${NOT_MID_WORD}eyJ(${T}+)\\.(${T}+(?:\\r?\\n${T}+)*)\\.(${T}+)${wrap(T)}`;

const whole = (m: RegExpExecArray): [number, number] => [m.index, m.index + m[0].length];

// -----------------------------------------------------------------------------
// The line rule
// -----------------------------------------------------------------------------

/**
 * A value with no digit that is shaped like an identifier — camelCase,
 * snake_case or a dotted member path — is code reaching for a value, not
 * the value. A plain lowercase word with no digit is still caught: it may
 * be a passphrase, and a miss costs more.
 */
function looksLikeIdentifier(value: string): boolean {
  if (/[0-9]/.test(value)) return false;
  if (!/^[A-Za-z_$][\w$.]*$/.test(value)) return false;
  return /[_.]|[a-z][A-Z]/.test(value);
}

/** Placeholders and template references, not values. */
const PLACEHOLDER_START = /^[<${[]/;

/** Trailing punctuation that belongs to the line, not the value. */
const TRAILING_PUNCTUATION = /[;,.)}\]>]+$/;

/** The span of a captured group: the group is the end of the match, so it starts where the match ends less its length. */
const tail = (m: RegExpExecArray, group: string): number => m.index + m[0].length - group.length;

// -----------------------------------------------------------------------------
// The list. Its order is the priority: where two kinds start at the same place
// the earlier one is reported (an Anthropic key is also OpenAI-shaped, and the
// more specific label is the useful one).
// -----------------------------------------------------------------------------

const KINDS: readonly SecretKind[] = [
  {
    id: "private_key_block",
    label: "a private key",
    rules: [
      {
        // BEGIN through the matching END line, inclusive. A header with no END (a paste cut short) takes the base64 lines under it.
        source:
          "-----BEGIN [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----(?:[\\s\\S]*?-----END [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----|(?:\\r?\\n[A-Za-z0-9+/=]+)*)",
        flags: "g",
      },
    ],
  },
  { id: "anthropic_key", label: "an Anthropic key", rules: [prefixed("sk-ant-", 20)] },
  { id: "openai_key", label: "an OpenAI key", rules: [prefixed("sk-(?:proj-|svcacct-|admin-)?", 20)] },
  {
    id: "github_token",
    label: "a GitHub token",
    rules: [prefixed("gh[pousr]_", 20, "[A-Za-z0-9]"), prefixed("github_pat_", 22, "[A-Za-z0-9_]")],
  },
  { id: "aws_access_key", label: "an AWS access key", rules: [prefixed("(?:AKIA|ASIA)", 16, "[0-9A-Z]")] },
  { id: "google_api_key", label: "a Google API key", rules: [prefixed("AIza", 35, "[0-9A-Za-z_-]")] },
  { id: "stripe_key", label: "a Stripe key", rules: [prefixed("(?:sk|rk)_(?:live|test)_", 16, "[A-Za-z0-9]")] },
  { id: "slack_token", label: "a Slack token", rules: [prefixed("xox[abposre]-", 10, "[A-Za-z0-9-]")] },
  { id: "supabase_secret_key", label: "a Supabase secret key", rules: [prefixed("sb_secret_", 20)] },
  { id: "netlify_token", label: "a Netlify token", rules: [prefixed("nfp_", 20, "[A-Za-z0-9]")] },
  {
    id: "service_role_jwt",
    label: "a Supabase service role key",
    rules: [{ source: JWT, flags: "g", span: (m) => (roleOf(m[2]) === "service_role" ? whole(m) : null) }],
  },
  {
    id: "jwt",
    label: "a login token (JWT)",
    rules: [
      {
        source: JWT,
        flags: "g",
        // Any JWT but the anon key (public by design) and a service-role key (above), when it is JWT-sized throughout.
        span: (m) => {
          const role = roleOf(m[2]);
          if (role === "anon" || role === "service_role") return null;
          return m[1].length >= 10 && m[2].startsWith("eyJ") && m[2].length >= 13 && m[3].length >= 10 ? whole(m) : null;
        },
      },
    ],
  },
  {
    id: "database_url",
    label: "a database address with a password in it",
    rules: [
      {
        // The whole URL goes, host and all: parsing out only the password is a way to leave part of it.
        source:
          "(?<![A-Za-z0-9])(?:postgres(?:ql)?|mysql|mongodb(?:\\+srv)?|rediss?|amqps?|mssql):\\/\\/[^\\s/@:]+:[^\\s@]+@[^\\s\"'<>)\\]]*",
        flags: "g",
      },
    ],
  },
  {
    id: "url_with_password",
    label: "a web address with a password in it",
    rules: [
      {
        // Any other scheme with `user:password@`, the password three characters or more. The whole URL goes, like a database's.
        source: "\\b[a-z][a-z0-9+.-]*:\\/\\/[^\\s/:@]+:[^\\s/@]{3,}@[^\\s/\"'<>)\\]][^\\s\"'<>)\\]]*",
        flags: "gi",
      },
    ],
  },
  {
    id: "bearer_token",
    label: "a bearer token",
    rules: [
      {
        // `Authorization: Bearer <token>` in any of the forms a header appears in text. The token goes; the header stays.
        source: "authorization[\"']?\\s*[:=]\\s*[\"']?bearer\\s+([A-Za-z0-9._~+/=-]{20,})",
        flags: "gi",
        span: (m) => [tail(m, m[1]), m.index + m[0].length],
      },
    ],
  },
  {
    id: "generic_assignment",
    label: "a secret set in a line",
    rules: [
      {
        // `api_key=`, `apikey:`, `secret=`, `token=`, `password=` and any longer name ending in one (OPENAI_API_KEY, access_token,
        // DB_PASSWORD), then 16 or more characters that are not a placeholder or an identifier. The name is kept: it is not the secret.
        source:
          "(?<![A-Za-z0-9])[A-Za-z0-9_-]{0,64}(?:api[_-]?key|secret|token|password|passwd|pwd)[\"']?\\s*[=:]\\s*[\"']?([^\\s\"'`(){}]{16,})(?=[\\s;,)\\]}\"'`]|$)",
        flags: "gi",
        span: (m) => {
          const value = m[1].replace(TRAILING_PUNCTUATION, "");
          if (value.length < 16 || PLACEHOLDER_START.test(value) || looksLikeIdentifier(value)) return null;
          const start = tail(m, m[1]);
          return [start, start + value.length];
        },
      },
      {
        // An upper-case setting that names a secret anywhere in it (SECRET_KEY_BASE, NETLIFY_AUTH_TOKEN, PASSWORD), then eight or more
        // characters of a key: a 14-character password set on a PASSWORD line is short, and still a password.
        source: "\\b[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|API_?KEY|PRIVATE_?KEY)[A-Z0-9_]*\\s*[=:]\\s*[\"']?([A-Za-z0-9_\\-+/=.]{8,})",
        flags: "g",
        span: (m) => [tail(m, m[1]), m.index + m[0].length],
      },
    ],
  },
];

/** Every kind, in priority order. (Typed on `KINDS` so this file holds no `NAME: value` line its own line rule would flag.) */
export const SECRET_KINDS = KINDS;

const LABELS: ReadonlyMap<string, string> = new Map(SECRET_KINDS.map((kind) => [kind.id, kind.label]));

/** A kind's label for its id, or the id itself for one this list doesn't know (a finding stored by an older scanner). */
export const secretKindLabel = (id: string): string => LABELS.get(id) ?? id;

// -----------------------------------------------------------------------------
// The finder
// -----------------------------------------------------------------------------

interface Compiled {
  kind: string;
  priority: number;
  pattern: RegExp;
  span: (match: RegExpExecArray) => [number, number] | null;
}

let compiled: Compiled[] | null = null;

/** Built on first use, not on load: a browser that can't compile a lookbehind fails a scan, not every page that imports this. */
function rules(): Compiled[] {
  if (compiled) return compiled;
  compiled = SECRET_KINDS.flatMap((kind, priority) =>
    kind.rules.map((rule) => ({ kind: kind.id, priority, pattern: new RegExp(rule.source, rule.flags), span: rule.span ?? whole })),
  );
  return compiled;
}

/**
 * Every secret in `text`, earliest first, as a kind's id and where it is. Where
 * two overlap, the earlier start wins; on the same start the higher-priority
 * kind, then the longer span. So a service-role JWT after `Bearer` is reported
 * once, as the JWT, and a key on an `API_KEY=` line once, as the key.
 */
export function findSecretSpans(text: string): SecretSpan[] {
  if (!text) return [];
  const spans: (SecretSpan & { priority: number })[] = [];
  for (const rule of rules()) {
    rule.pattern.lastIndex = 0;
    let match = rule.pattern.exec(text);
    while (match !== null) {
      const at = rule.span(match);
      if (at && at[1] > at[0]) spans.push({ kind: rule.kind, start: at[0], end: at[1], priority: rule.priority });
      // None of the patterns can match zero characters; the guard costs nothing and the alternative is a loop that never ends.
      if (match.index === rule.pattern.lastIndex) rule.pattern.lastIndex += 1;
      match = rule.pattern.exec(text);
    }
  }
  spans.sort((a, b) => a.start - b.start || a.priority - b.priority || b.end - a.end);
  const kept: SecretSpan[] = [];
  let lastEnd = -1;
  for (const { kind, start, end } of spans) {
    if (start < lastEnd) continue;
    kept.push({ kind, start, end });
    lastEnd = end;
  }
  return kept;
}
