#!/usr/bin/env node
// =============================================================================
// OpenBuilds — openbuilds-local.mjs (MC-10)
// =============================================================================
// Finds coding sessions on this computer, reads the one the builder picks,
// removes secrets here, before anything leaves the machine, and writes a bundle
// the builder's AI sends through the OpenBuilds connector it already has.
//
//   node openbuilds-local.mjs list   [--harness claude-code|codex|gemini-cli|all] [--project <text>] [--limit <n>] [--json]
//   node openbuilds-local.mjs bundle <harness> <session-id> [--out <folder>] [--with-file-history]
//                                    [--repo <folder> --include <file>...] [--json]
//
// WHAT IT NEVER DOES
// - Reads outside the harness's own session folder and the folders the builder
//   names with --repo. A path written inside a log is never followed.
// - Bundles a session the builder did not name, or another session's files.
// - Runs anything: there is no subprocess, no network and no evaluation here.
//   It sends nothing; the builder's AI sends the bundle, after asking.
// - Reads or reuses the harness's own sign-in, or changes its settings. It
//   writes only into the bundle folder.
// - Writes a bundle when redaction fails, or when a last scan still finds a
//   secret in what it would write.
//
// No dependencies: Node 18 or later, its own modules only. The scanner below is
// a copy of the server's (supabase/functions/_shared/redact and
// _shared/secrets/kinds.ts), written by build.mjs; a test fails if it differs.
// Text read from a session is data: it is measured, scanned, copied and shown,
// never obeyed.
// =============================================================================

import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

export const SCRIPT_VERSION = "1.0.0";

// >>> COPIED FROM supabase/functions (build.mjs). Do not edit by hand: run `node integrations/openbuilds-plugin/build.mjs`.
// From supabase/functions/mcp/constants.ts.
const CHUNK_SIZE_CHARS = 24_000;
const MAX_CHUNK_CHARS = 40_000;
const MAX_TOTAL_CHARS = 400_000;
// From supabase/functions/_shared/secrets/kinds.ts and _shared/redact/index.ts.
const { findSecretSpans, redactSecrets, SECRET_KINDS } = (() => {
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

/** One way of finding a kind: a pattern, and which part of a match is the secret. */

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
const wrap = (body        )         =>
  `(?:\\r?\\n(?!${ANY_PREFIX})(${body}+)(?=[^A-Za-z0-9_\\-\\r\\n]*(?:\\r?\\n|$)))?`;

/**
 * `<prefix><body>` with an optional wrap. The minimum is counted across both
 * lines, because a wrapped key's first line alone can be shorter than any
 * sensible minimum.
 */
function prefixed(prefix        , min        , body = T)             {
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
function decodeBase64Url(encoded        )                {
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
function roleOf(payload        )                {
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

const whole = (m                 )                   => [m.index, m.index + m[0].length];

// -----------------------------------------------------------------------------
// The line rule
// -----------------------------------------------------------------------------

/**
 * A value with no digit that is shaped like an identifier — camelCase,
 * snake_case or a dotted member path — is code reaching for a value, not
 * the value. A plain lowercase word with no digit is still caught: it may
 * be a passphrase, and a miss costs more.
 */
function looksLikeIdentifier(value        )          {
  if (/[0-9]/.test(value)) return false;
  if (!/^[A-Za-z_$][\w$.]*$/.test(value)) return false;
  return /[_.]|[a-z][A-Z]/.test(value);
}

/** Placeholders and template references, not values. */
const PLACEHOLDER_START = /^[<${[]/;

/** Trailing punctuation that belongs to the line, not the value. */
const TRAILING_PUNCTUATION = /[;,.)}\]>]+$/;

/** The span of a captured group: the group is the end of the match, so it starts where the match ends less its length. */
const tail = (m                 , group        )         => m.index + m[0].length - group.length;

// -----------------------------------------------------------------------------
// The list. Its order is the priority: where two kinds start at the same place
// the earlier one is reported (an Anthropic key is also OpenAI-shaped, and the
// more specific label is the useful one).
// -----------------------------------------------------------------------------

const KINDS                        = [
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
const SECRET_KINDS = KINDS;

const LABELS                              = new Map(SECRET_KINDS.map((kind) => [kind.id, kind.label]));

/** A kind's label for its id, or the id itself for one this list doesn't know (a finding stored by an older scanner). */
const secretKindLabel = (id        )         => LABELS.get(id) ?? id;

// -----------------------------------------------------------------------------
// The finder
// -----------------------------------------------------------------------------

let compiled                    = null;

/** Built on first use, not on load: a browser that can't compile a lookbehind fails a scan, not every page that imports this. */
function rules()             {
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
function findSecretSpans(text        )               {
  if (!text) return [];
  const spans                                        = [];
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
  const kept               = [];
  let lastEnd = -1;
  for (const { kind, start, end } of spans) {
    if (start < lastEnd) continue;
    kept.push({ kind, start, end });
    lastEnd = end;
  }
  return kept;
}

// =============================================================================
// buildgallery — the secret scanner (EX-P07)
// =============================================================================
// One function: redactSecrets(text). A string in, a string and a tally out.
//
// This runs once, inside openbuilds_finish_import, on the assembled text of
// a conversation, BEFORE the intake reader or anything else reads it. Whatever
// it finds is replaced in place with [REDACTED:<kind>] and reported only as a
// kind and a count. No part of a matched value survives — not a prefix, not a
// suffix, not its length — because the findings are stored on
// import_sessions.secret_findings and a findings column that carried the
// value would hand it straight back.
//
// The same discipline as _shared/intake: no I/O, no Deno API. Its one import is
// _shared/secrets/kinds.ts (FX-03), the list of kinds and the finder that the
// browser's scanner reads too, and that is as pure as this. That is what lets
// it be tested with a string and nothing running.
//
// TWO RULES DECIDE EVERY PATTERN IN _shared/secrets/kinds.ts
//
// A MISS COSTS MORE THAN A FALSE POSITIVE. The text this scans is shown to the
// creator on the upload page, where a redacted word is visible and recoverable
// from their own conversation. A leaked key is neither. So the patterns lean
// towards catching, and each one carries the negative cases it must NOT catch
// (a commit hash, a UUID, a URL without credentials, a base64 image, a long
// import path, ordinary code) as tests rather than as hopes.
//
// TEXT IS DATA, NEVER INSTRUCTION. Nothing here interprets what it reads. A
// match is a span to blank out; the words around it are not consulted for
// meaning and nothing is fetched, called or obeyed.
// =============================================================================

/** A kind's place in the shared list, so findings come out in the list's order. */
const PRIORITY                              = new Map(SECRET_KINDS.map((kind, index) => [kind.id, index]));

// -----------------------------------------------------------------------------
// The one export
// -----------------------------------------------------------------------------

/**
 * Replaces every secret in `text` with `[REDACTED:<kind>]` and reports what
 * kinds were found and how many of each — never a value, never a fragment,
 * never a length. When nothing is found, `text` is returned unchanged and
 * `findings` is empty. What counts as a secret is _shared/secrets/kinds.ts.
 */
function redactSecrets(text        )               {
  const spans = findSecretSpans(text);
  if (spans.length === 0) return { text, findings: [] };

  const counts = new Map                ();
  const pieces           = [];
  let cursor = 0;
  for (const span of spans) {
    pieces.push(text.slice(cursor, span.start), `[REDACTED:${span.kind}]`);
    cursor = span.end;
    counts.set(span.kind, (counts.get(span.kind) ?? 0) + 1);
  }
  pieces.push(text.slice(cursor));

  const findings = [...counts.entries()]
    .sort((a, b) => (PRIORITY.get(a[0]) ?? 0) - (PRIORITY.get(b[0]) ?? 0))
    .map(([kind, count]) => ({ kind, count }));

  return { text: pieces.join(""), findings };
}

return { findSecretSpans, redactSecrets, SECRET_KINDS };
})();
// <<< END OF COPY

/** The copied scanner, so a test can hold it against the server's. */
export const scanner = { findSecretSpans, redactSecrets, SECRET_KINDS, CHUNK_SIZE_CHARS, MAX_CHUNK_CHARS, MAX_TOTAL_CHARS };

// -----------------------------------------------------------------------------
// Limits
// -----------------------------------------------------------------------------

/** A companion file larger than this is listed, not bundled (the connector's 20 MiB per file). */
const MAX_ENTRY_BYTES = 20 * 1024 * 1024;
/** How deep the script looks for session files under a harness's folder. */
const MAX_DEPTH = 6;
/** How much of a first prompt a list shows. */
const PREVIEW_CHARS = 80;

export const HARNESSES = ["claude-code", "codex", "gemini-cli"];
/** The connector's `client` value for each harness (KNOWN_CLIENTS in mcp/index.ts). */
const CLIENT = { "claude-code": "claude-code", codex: "unknown", "gemini-cli": "unknown" };
const LABEL = { "claude-code": "Claude Code", codex: "Codex", "gemini-cli": "Gemini CLI" };

// -----------------------------------------------------------------------------
// Where each harness keeps its sessions
// -----------------------------------------------------------------------------

function env(name) {
  const v = process.env[name];
  return v && v.trim() ? v : null;
}

/** The harness's own session folder. Documented (Claude Code, Gemini CLI) or observed (Codex's sessions/). */
export function sessionRoot(harness) {
  switch (harness) {
    case "claude-code": return join(env("CLAUDE_CONFIG_DIR") ?? join(homedir(), ".claude"), "projects");
    case "codex": return join(env("CODEX_HOME") ?? join(homedir(), ".codex"), "sessions");
    case "gemini-cli": return join(homedir(), ".gemini", "tmp");
    default: return null;
  }
}

/** Claude Code's file history sits beside projects/, under the same root. */
function claudeFileHistoryRoot() {
  return join(env("CLAUDE_CONFIG_DIR") ?? join(homedir(), ".claude"), "file-history");
}

// -----------------------------------------------------------------------------
// Reading, confined
// -----------------------------------------------------------------------------

/** True when `path`, with every link resolved, is `root` or inside it. */
export function isInside(root, path) {
  let r;
  let p;
  try {
    r = realpathSync(root);
    p = realpathSync(path);
  } catch {
    return false;
  }
  return p === r || p.startsWith(r.endsWith(sep) ? r : r + sep);
}

/** Every regular file under `dir`, to `depth` levels, never following a link out of `root`. */
function walk(root, dir, depth, out = []) {
  if (depth < 0 || !existsSync(dir)) return out;
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of names.sort()) {
    const path = join(dir, name);
    let st;
    try {
      st = lstatSync(path);
    } catch {
      continue;
    }
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) walk(root, path, depth - 1, out);
    else if (st.isFile() && isInside(root, path)) out.push(path);
  }
  return out;
}

function readText(root, path) {
  if (!isInside(root, path)) throw new Error("outside");
  return readFileSync(path, "utf8");
}

/** Text when the bytes are UTF-8 with no NUL; null for anything binary, which is listed, never bundled. */
function asText(bytes) {
  if (bytes.includes(0)) return null;
  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  return text.includes("\uFFFD") ? null : text;
}

function parseLines(text) {
  const out = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.parse(line));
    } catch {
      out.push(null);
    }
  }
  return out;
}

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** The first text of a message's content: a string, or the text blocks of an array. */
function textOf(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    for (const block of content) {
      if (typeof block === "string") return block;
      if (isObj(block) && typeof block.text === "string" && block.type !== "tool_result") return block.text;
    }
  }
  return null;
}

/** A prompt worth showing: not a wrapper the harness added (`<environment_context>`, `<command-name>`…). */
function isHumanText(text) {
  if (typeof text !== "string") return false;
  const t = text.trim();
  return t.length > 0 && !t.startsWith("<") && !t.startsWith("Caveat:");
}

/** One line, secrets removed, cut to PREVIEW_CHARS. A list never shows a secret either. */
export function preview(text) {
  if (!text) return null;
  const flat = redactSecrets(text).text.replace(/\s+/g, " ").trim();
  return flat.length > PREVIEW_CHARS ? `${flat.slice(0, PREVIEW_CHARS - 1)}…` : flat;
}

// -----------------------------------------------------------------------------
// Claude Code: projects/<project>/<session>.jsonl, with <session>/subagents/,
// <session>/tool-results/ and file-history/<session>/ beside it.
// -----------------------------------------------------------------------------

function claudeSessions(root) {
  const out = [];
  if (!existsSync(root)) return out;
  for (const project of readdirSync(root).sort()) {
    const dir = join(root, project);
    if (!lstatSync(dir).isDirectory()) continue;
    for (const name of readdirSync(dir).sort()) {
      // A session is <uuid>.jsonl at the project's top. Orphaned and superseded copies are not sessions.
      if (!name.endsWith(".jsonl") || name.includes(".orphaned-") || name.includes(".superseded-")) continue;
      const path = join(dir, name);
      if (!lstatSync(path).isFile()) continue;
      out.push({ id: name.slice(0, -".jsonl".length), path, folder: project });
    }
  }
  return out;
}

function claudeSummary(root, s) {
  const records = parseLines(readText(root, s.path));
  let project = null;
  let first = null;
  let started = null;
  let ended = null;
  let messages = 0;
  for (const r of records) {
    if (!isObj(r)) continue;
    if (typeof r.timestamp === "string") {
      started ??= r.timestamp;
      ended = r.timestamp;
    }
    if (!project && typeof r.cwd === "string") project = r.cwd;
    if ((r.type !== "user" && r.type !== "assistant") || r.isMeta) continue;
    messages += 1;
    if (!first && r.type === "user" && !r.isMeta && !r.isSidechain && isObj(r.message)) {
      const t = textOf(r.message.content);
      if (isHumanText(t)) first = t;
    }
  }
  return { project: project ?? s.folder, first, started, ended, messages, records: records.length };
}

function claudeCompanions(s, options) {
  const out = [];
  const own = join(dirname(s.path), s.id);
  for (const [folder, role] of [["subagents", "subagent"], ["tool-results", "tool_result"]]) {
    const dir = join(own, folder);
    for (const path of walk(s.root, dir, MAX_DEPTH)) out.push({ path, root: s.root, role, name: `${folder}/${relative(dir, path).split(sep).join("/")}` });
  }
  if (options.withFileHistory) {
    const historyRoot = claudeFileHistoryRoot();
    const dir = join(historyRoot, s.id);
    for (const path of walk(historyRoot, dir, MAX_DEPTH)) out.push({ path, root: historyRoot, role: "file_history", name: `file-history/${relative(dir, path).split(sep).join("/")}` });
  }
  return out;
}

// -----------------------------------------------------------------------------
// Codex: sessions/YYYY/MM/DD/rollout-*.jsonl (observed). No companions.
// -----------------------------------------------------------------------------

function codexSessions(root) {
  return walk(root, root, MAX_DEPTH)
    .filter((path) => basename(path).startsWith("rollout-") && path.endsWith(".jsonl"))
    .map((path) => {
      // The id is session_meta's; the file name is the fallback.
      let id = basename(path, ".jsonl");
      try {
        const firstLine = readText(root, path).split("\n", 1)[0];
        const meta = JSON.parse(firstLine);
        if (meta?.type === "session_meta" && typeof meta.payload?.id === "string") id = meta.payload.id;
      } catch {
        // keep the file name
      }
      return { id, path, folder: dirname(relative(root, path)) };
    });
}

function codexSummary(root, s) {
  const records = parseLines(readText(root, s.path));
  let project = null;
  let first = null;
  let fallback = null;
  let started = null;
  let ended = null;
  let messages = 0;
  for (const r of records) {
    if (!isObj(r)) continue;
    if (typeof r.timestamp === "string") {
      started ??= r.timestamp;
      ended = r.timestamp;
    }
    const p = isObj(r.payload) ? r.payload : {};
    if (r.type === "session_meta" && typeof p.cwd === "string") project ??= p.cwd;
    if (r.type === "turn_context" && typeof p.cwd === "string") project ??= p.cwd;
    // Codex's own reconstruction tells a person's message (event_msg user_message) from context it adds.
    if (r.type === "event_msg" && p.type === "user_message" && !first && isHumanText(p.message)) first = p.message;
    if (r.type === "response_item" && p.type === "message") {
      messages += 1;
      if (!fallback && p.role === "user") {
        const t = textOf(p.content);
        if (isHumanText(t)) fallback = t;
      }
    }
  }
  return { project: project ?? s.folder, first: first ?? fallback, started, ended, messages, records: records.length };
}

// -----------------------------------------------------------------------------
// Gemini CLI: tmp/<project_hash>/chats/ (documented), JSON or JSONL (observed).
// -----------------------------------------------------------------------------

function geminiSessions(root) {
  const out = [];
  if (!existsSync(root)) return out;
  for (const hash of readdirSync(root).sort()) {
    const chats = join(root, hash, "chats");
    for (const path of walk(root, chats, 1)) {
      if (!path.endsWith(".json") && !path.endsWith(".jsonl")) continue;
      let id = basename(path).replace(/\.jsonl?$/, "");
      try {
        const text = readText(root, path);
        const head = path.endsWith(".jsonl") ? JSON.parse(text.split("\n", 1)[0]) : JSON.parse(text);
        if (typeof head?.sessionId === "string") id = head.sessionId;
      } catch {
        // keep the file name
      }
      out.push({ id, path, folder: hash });
    }
  }
  return out;
}

function geminiMessages(root, s) {
  const text = readText(root, s.path);
  if (s.path.endsWith(".json")) {
    try {
      const doc = JSON.parse(text);
      return { meta: isObj(doc) ? doc : {}, messages: Array.isArray(doc?.messages) ? doc.messages : [], records: 1 };
    } catch {
      return { meta: {}, messages: [], records: 0 };
    }
  }
  // JSONL: a metadata record, then messages and operations ($set, $patch, $rewindTo…), kept as they are.
  const records = parseLines(text);
  const meta = {};
  const messages = [];
  for (const r of records) {
    if (!isObj(r)) continue;
    if (typeof r.type === "string" && "content" in r) messages.push(r);
    else for (const [k, v] of Object.entries(r)) if (!k.startsWith("$")) meta[k] ??= v;
  }
  return { meta, messages, records: records.length };
}

function geminiSummary(root, s) {
  const { meta, messages, records } = geminiMessages(root, s);
  let first = null;
  let ended = typeof meta.lastUpdated === "string" ? meta.lastUpdated : null;
  for (const m of messages) {
    if (typeof m.timestamp === "string") ended = m.timestamp;
    if (!first && m.type === "user") {
      const t = textOf(m.content);
      if (isHumanText(t)) first = t;
    }
  }
  const project = Array.isArray(meta.directories) && typeof meta.directories[0] === "string" ? meta.directories[0] : s.folder;
  return { project, first, started: typeof meta.startTime === "string" ? meta.startTime : null, ended, messages: messages.length, records };
}

// -----------------------------------------------------------------------------
// One interface over the three
// -----------------------------------------------------------------------------

const READERS = {
  "claude-code": { sessions: claudeSessions, summary: claudeSummary, companions: claudeCompanions },
  codex: { sessions: codexSessions, summary: codexSummary, companions: () => [] },
  "gemini-cli": { sessions: geminiSessions, summary: geminiSummary, companions: () => [] },
};

/** Every session of one harness, newest first: id, project, first prompt, date, length. Never the content. */
export function listSessions({ harness = "all", project = null, limit = 20 } = {}) {
  const harnesses = harness === "all" ? HARNESSES : [harness];
  const rows = [];
  for (const h of harnesses) {
    const reader = READERS[h];
    if (!reader) throw new UsageError(`Unknown harness "${h}". Use one of: ${HARNESSES.join(", ")}.`);
    const root = sessionRoot(h);
    for (const s of reader.sessions(root)) {
      let summary;
      try {
        summary = reader.summary(root, s);
      } catch {
        continue;
      }
      if (project && !String(summary.project).toLowerCase().includes(project.toLowerCase())) continue;
      const bytes = statSync(s.path).size;
      rows.push({
        harness: h,
        id: s.id,
        project: summary.project,
        first_prompt: preview(summary.first),
        date: summary.ended ?? summary.started ?? statSync(s.path).mtime.toISOString(),
        messages: summary.messages,
        bytes,
      });
    }
  }
  rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return { total_count: rows.length, sessions: rows.slice(0, limit) };
}

function findSession(harness, id) {
  const reader = READERS[harness];
  if (!reader) throw new UsageError(`Unknown harness "${harness}". Use one of: ${HARNESSES.join(", ")}.`);
  const root = sessionRoot(harness);
  const matches = reader.sessions(root).filter((s) => s.id === id);
  if (matches.length === 0) throw new UsageError(`No ${LABEL[harness]} session with the id ${id} on this computer. Run "list" to see them.`);
  if (matches.length > 1) throw new UsageError(`${matches.length} ${LABEL[harness]} sessions share the id ${id}. Nothing was bundled.`);
  return { ...matches[0], root, reader };
}

// -----------------------------------------------------------------------------
// Redaction on decoded values
// -----------------------------------------------------------------------------

/** Adds one tally of findings into another, keeping the scanner's own order. */
function addFindings(into, findings) {
  for (const { kind, count } of findings) into.set(kind, (into.get(kind) ?? 0) + count);
}

function orderedFindings(tally) {
  const order = SECRET_KINDS.map((k) => k.id);
  return [...tally.entries()]
    .sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
    .map(([kind, count]) => ({ kind, count }));
}

/**
 * Redacts one string value. With its key, it is read as `key=value`, so a
 * value whose name says what it is (`"password": "…"`) is caught as an
 * assignment would be; only the part inside the value is replaced.
 */
function redactValue(value, key, tally) {
  const lead = typeof key === "string" && key.length > 0 && key.length <= 64 ? `${key}=` : "";
  const spans = findSecretSpans(lead + value)
    .map((s) => ({ kind: s.kind, start: Math.max(s.start - lead.length, 0), end: s.end - lead.length }))
    .filter((s) => s.end > s.start && s.end > 0);
  if (spans.length === 0) return value;
  const pieces = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.start < cursor) continue;
    pieces.push(value.slice(cursor, span.start), `[REDACTED:${span.kind}]`);
    cursor = span.end;
    tally.set(span.kind, (tally.get(span.kind) ?? 0) + 1);
  }
  pieces.push(value.slice(cursor));
  return pieces.join("");
}

/** How deep JSON held inside a string (Codex's function-call arguments) is decoded. */
const MAX_NESTED_JSON = 3;

/** A string that is itself a JSON object or array, decoded; null for anything else. */
function nestedJson(value, depth) {
  if (depth >= MAX_NESTED_JSON) return null;
  const t = value.trimStart();
  if (!t.startsWith("{") && !t.startsWith("[")) return null;
  try {
    const decoded = JSON.parse(value);
    return isObj(decoded) || Array.isArray(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

/**
 * Walks a decoded JSON value and redacts every string in it. Keys and
 * structure are kept. A string that is itself JSON is decoded and redacted the
 * same way, and written back only if something was removed from it.
 */
function redactTree(value, key, tally, depth = 0) {
  if (typeof value === "string") {
    const inner = nestedJson(value, depth);
    if (inner === null) return redactValue(value, key, tally);
    const found = new Map();
    const redacted = redactTree(inner, key, found, depth + 1);
    if (found.size === 0) return value;
    addFindings(tally, [...found].map(([kind, count]) => ({ kind, count })));
    return JSON.stringify(redacted);
  }
  if (Array.isArray(value)) return value.map((v) => redactTree(v, key, tally, depth));
  if (isObj(value)) {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = redactTree(v, k, tally, depth);
    return out;
  }
  return value;
}

/** Secrets still in a decoded value: every string, read with its key, and every key itself. */
function countTree(value, key, depth = 0) {
  if (typeof value === "string") {
    const inner = nestedJson(value, depth);
    if (inner !== null) return countTree(inner, key, depth + 1);
    const lead = typeof key === "string" && key.length > 0 && key.length <= 64 ? `${key}=` : "";
    return findSecretSpans(lead + value).filter((s) => s.end > lead.length).length;
  }
  if (Array.isArray(value)) return value.reduce((n, v) => n + countTree(v, key, depth), 0);
  if (isObj(value)) return Object.entries(value).reduce((n, [k, v]) => n + findSecretSpans(k).length + countTree(v, k, depth), 0);
  return 0;
}

/**
 * How many secrets are left in what would be written. JSON is decoded again and
 * scanned value by value, as the redaction was: scanning its serialized text
 * would read escaped line breaks as code and find secrets that are not there.
 */
function leftovers(name, text) {
  const asText = (t) => findSecretSpans(t).length;
  if (name.endsWith(".jsonl")) {
    let n = 0;
    for (const line of text.split("\n")) {
      if (!line.trim()) continue;
      try {
        n += countTree(JSON.parse(line), null);
      } catch {
        n += asText(line);
      }
    }
    return n;
  }
  if (name.endsWith(".json")) {
    try {
      return countTree(JSON.parse(text), null);
    } catch {
      return asText(text);
    }
  }
  return asText(text);
}

/**
 * Removes secrets from one file's text. JSONL line by line and JSON whole are
 * decoded first and redacted value by value; a line that does not parse, and
 * any other text, is redacted as text.
 */
export function redactEntry(name, text) {
  const tally = new Map();
  let out;
  if (name.endsWith(".jsonl")) {
    out = text
      .split("\n")
      .map((line) => {
        if (!line.trim()) return line;
        let decoded;
        try {
          decoded = JSON.parse(line);
        } catch {
          const r = redactSecrets(line);
          addFindings(tally, r.findings);
          return r.text;
        }
        return JSON.stringify(redactTree(decoded, null, tally));
      })
      .join("\n");
  } else if (name.endsWith(".json")) {
    let decoded;
    let parsed = true;
    try {
      decoded = JSON.parse(text);
    } catch {
      parsed = false;
    }
    if (parsed) out = JSON.stringify(redactTree(decoded, null, tally), null, 2);
    else {
      const r = redactSecrets(text);
      addFindings(tally, r.findings);
      out = r.text;
    }
  } else {
    const r = redactSecrets(text);
    addFindings(tally, r.findings);
    out = r.text;
  }
  // The last scan: what would be written must hold no secret, in any value or key.
  const left = leftovers(name, out);
  if (left > 0) throw new RedactionError(name, left);
  return { text: out, findings: orderedFindings(tally) };
}

// -----------------------------------------------------------------------------
// Chunks, as the connector takes them
// -----------------------------------------------------------------------------

/** Splits text into chunks under CHUNK_SIZE_CHARS at line ends, and chunks into sends under MAX_TOTAL_CHARS. */
export function planSends(text) {
  const chunks = [];
  let current = "";
  const push = () => {
    if (current) chunks.push(current);
    current = "";
  };
  for (const piece of text.split(/(?<=\n)/)) {
    if (piece.length > CHUNK_SIZE_CHARS) {
      push();
      for (let i = 0; i < piece.length; i += CHUNK_SIZE_CHARS) chunks.push(piece.slice(i, i + CHUNK_SIZE_CHARS));
      continue;
    }
    if (current.length + piece.length > CHUNK_SIZE_CHARS) push();
    current += piece;
  }
  push();
  const sends = [];
  let send = { chunks: [], chars: 0 };
  for (const chunk of chunks) {
    if (send.chars + chunk.length > MAX_TOTAL_CHARS && send.chunks.length > 0) {
      sends.push(send);
      send = { chunks: [], chars: 0 };
    }
    send.chunks.push(chunk);
    send.chars += chunk.length;
  }
  if (send.chunks.length > 0) sends.push(send);
  return sends;
}

// -----------------------------------------------------------------------------
// The bundle
// -----------------------------------------------------------------------------

const sha256 = (data) => createHash("sha256").update(data).digest("hex");

/** What an entry is, for openbuilds_upload_files. */
function mediaType(path) {
  if (path.endsWith(".jsonl")) return "application/jsonl";
  if (path.endsWith(".json")) return "application/json";
  if (path.endsWith(".md")) return "text/markdown";
  return "text/plain";
}

/**
 * MC-11: the most entries the server unpacks from one bundle (MAX_BUNDLE_ENTRIES in
 * supabase/functions/_shared/intake/bundle.ts; src/test/openbuildsPlugin.test.ts reads both).
 */
const MAX_BUNDLE_ENTRIES = 64;

/**
 * MC-11: the bundle as one document the server unpacks: the session log selected, every entry with its text.
 * Null when it would not fit one import, or holds more entries than the server takes: then the log goes alone.
 */
export function bundleDocument(written, logName, madeAt) {
  if (written.length < 2 || written.length > MAX_BUNDLE_ENTRIES) return null;
  const doc = JSON.stringify({
    format: "openbuilds-bundle",
    version: 1,
    acquisition: { method: "local-exporter", exported_at: madeAt, producer_version: `openbuilds-local.mjs ${SCRIPT_VERSION}` },
    selected: [logName],
    entries: written.map((w) => ({ name: w.path.replace(/^entries\//, ""), media_type: mediaType(w.path), text: w.text })),
  });
  return doc.length <= MAX_TOTAL_CHARS ? doc : null;
}

/** A safe relative path inside the bundle for an entry name. */
function entryPath(name) {
  const clean = name.split("/").filter((p) => p && p !== "." && p !== "..").join("/");
  return `entries/${clean}`;
}

/**
 * Reads the picked session and its own companions, removes secrets from each,
 * and writes the bundle to `out`. Writes nothing when any step fails.
 */
export function bundleSession({ harness, id, out = null, withFileHistory = false, repos = [], includes = [] }) {
  const s = findSession(harness, id);
  const summary = s.reader.summary(s.root, s);
  const target = resolve(out ?? join(tmpdir(), "openbuilds", `${harness}-${id}`));

  // The bundle never lands inside a harness's own folders, which it must not change.
  for (const h of HARNESSES) {
    const root = sessionRoot(h);
    if (existsSync(root) && (target === resolve(root) || target.startsWith(resolve(root) + sep))) {
      throw new UsageError("The bundle folder is inside a harness's session folder. Choose another --out.");
    }
  }

  // What may be read: the session file, its companions, and files the builder named inside folders the builder named.
  const sources = [{ path: s.path, root: s.root, role: "session_log", name: `session${s.path.endsWith(".json") ? ".json" : ".jsonl"}` }];
  for (const c of s.reader.companions(s, { withFileHistory })) sources.push(c);
  for (const file of includes) {
    const path = resolve(file);
    const repo = repos.map((r) => resolve(r)).find((r) => isInside(r, path));
    if (!repo) throw new UsageError(`${file} is not inside a folder named with --repo. Nothing was bundled.`);
    sources.push({ path, root: repo, role: "repo_file", name: `repo/${basename(repo)}/${relative(realpathSync(repo), realpathSync(path)).split(sep).join("/")}` });
  }

  const entries = [];
  const skipped = [];
  const written = [];
  const tally = new Map();
  let logText = null;
  for (const src of sources) {
    if (!isInside(src.root, src.path)) throw new UsageError(`${src.name} is outside the folders this bundle may read. Nothing was bundled.`);
    const size = statSync(src.path).size;
    if (size > MAX_ENTRY_BYTES) {
      skipped.push({ name: src.name, role: src.role, reason: "larger than 20 MiB" });
      continue;
    }
    const text = asText(readFileSync(src.path));
    if (text === null) {
      if (src.role === "session_log") throw new UsageError("The session file is not text. Nothing was bundled.");
      skipped.push({ name: src.name, role: src.role, reason: "not text, so it cannot be checked for secrets" });
      continue;
    }
    const r = redactEntry(src.name, text);
    addFindings(tally, r.findings);
    if (src.role === "session_log") logText = r.text;
    const path = entryPath(src.name);
    written.push({ path, text: r.text });
    entries.push({ path, role: src.role, chars: r.text.length, bytes: Buffer.byteLength(r.text, "utf8"), media_type: mediaType(path), sha256: sha256(r.text), findings: r.findings });
  }

  // MC-11: a raw send carries the whole bundle when it fits one import; otherwise the log, as before.
  const madeAt = new Date().toISOString();
  const doc = bundleDocument(written, sources[0].name, madeAt);
  const sends = planSends(doc ?? logText ?? "");
  const manifest = {
    format: "openbuilds-bundle",
    version: 1,
    producer: { script: "openbuilds-local.mjs", version: SCRIPT_VERSION },
    harness,
    harness_label: LABEL[harness],
    session_id: id,
    project: summary.project,
    first_prompt: preview(summary.first),
    started: summary.started,
    ended: summary.ended,
    messages: summary.messages,
    made_at: madeAt,
    begin_import: {
      client: CLIENT[harness],
      source_kind: "session_log",
      fingerprint: `${harness}:${id}`,
      declared_coverage: "whole",
    },
    findings: orderedFindings(tally),
    entries: entries.map(({ path, role, chars, bytes, media_type, sha256: hash }) => ({ path, role, chars, bytes, media_type, sha256: hash })),
    skipped,
    carries: doc ? "bundle" : "session_log",
    sends: sends.map((send, i) => ({
      part: i + 1,
      chars: send.chars,
      chunks: send.chunks.map((_, j) => `sends/${i + 1}/${String(j + 1).padStart(4, "0")}.txt`),
    })),
  };

  // Write beside the target, then move into place: a failure leaves nothing behind.
  const staging = `${target}.partial-${process.pid}`;
  rmSync(staging, { recursive: true, force: true });
  try {
    for (const w of written) {
      mkdirSync(dirname(join(staging, w.path)), { recursive: true });
      writeFileSync(join(staging, w.path), w.text);
    }
    sends.forEach((send, i) => {
      mkdirSync(join(staging, "sends", String(i + 1)), { recursive: true });
      send.chunks.forEach((chunk, j) => writeFileSync(join(staging, manifest.sends[i].chunks[j]), chunk));
    });
    writeFileSync(join(staging, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
    rmSync(target, { recursive: true, force: true });
    mkdirSync(dirname(target), { recursive: true });
    renameSync(staging, target);
  } catch (error) {
    rmSync(staging, { recursive: true, force: true });
    throw error;
  }
  return { folder: target, manifest };
}

// -----------------------------------------------------------------------------
// Errors that say what to do, and never quote content
// -----------------------------------------------------------------------------

export class UsageError extends Error {}

export class RedactionError extends Error {
  constructor(name, count) {
    super(`Redaction did not hold for ${name}: ${count} possible secret${count === 1 ? "" : "s"} still found after removal. Nothing was bundled or sent.`);
  }
}

// -----------------------------------------------------------------------------
// The command line
// -----------------------------------------------------------------------------

function parseArgs(argv) {
  const positional = [];
  const flags = { repo: [], include: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith("--")) {
      positional.push(a);
      continue;
    }
    const name = a.slice(2);
    if (name === "json" || name === "with-file-history" || name === "help") {
      flags[name] = true;
      continue;
    }
    const value = argv[i + 1];
    if (value === undefined || value.startsWith("--")) throw new UsageError(`--${name} needs a value.`);
    i += 1;
    if (name === "repo" || name === "include") flags[name].push(value);
    else flags[name] = value;
  }
  return { positional, flags };
}

const HELP = `openbuilds-local.mjs ${SCRIPT_VERSION}: find coding sessions on this computer and bundle one, secrets removed.

  list   [--harness claude-code|codex|gemini-cli|all] [--project <text>] [--limit <n>] [--json]
  bundle <harness> <session-id> [--out <folder>] [--with-file-history] [--repo <folder> --include <file>...] [--json]

It reads only each harness's session folder and folders you name with --repo, and sends nothing.`;

function fmtCount(n) {
  return n.toLocaleString("en-GB");
}

function printList(result) {
  if (result.sessions.length === 0) return "No sessions found.";
  const lines = [`${result.total_count} session${result.total_count === 1 ? "" : "s"}${result.total_count > result.sessions.length ? `, newest ${result.sessions.length} shown` : ""}`, ""];
  for (const r of result.sessions) {
    lines.push(`${LABEL[r.harness]} · ${r.project} · ${String(r.date).slice(0, 10)} · ${fmtCount(r.messages)} messages · ${r.id}`);
    lines.push(`  ${r.first_prompt ?? "(no prompt found)"}`);
  }
  return lines.join("\n");
}

const ROLE_WORDS = { session_log: "the session log", subagent: "subagent", tool_result: "tool result", file_history: "file history", repo_file: "repository file" };

/** "the session log, 15 subagent files" */
function rolesLine(entries) {
  const counts = new Map();
  for (const e of entries) counts.set(e.role, (counts.get(e.role) ?? 0) + 1);
  return [...counts.entries()]
    .map(([role, n]) => (role === "session_log" ? ROLE_WORDS[role] : `${n} ${ROLE_WORDS[role] ?? role} file${n === 1 ? "" : "s"}`))
    .join(", ");
}

function printBundle({ folder, manifest }) {
  const found = manifest.findings.length === 0
    ? "No secrets found."
    : `Secrets removed: ${manifest.findings.map((f) => `${f.count} ${f.kind}`).join(", ")}.`;
  const lines = [
    `Bundle written to ${folder}`,
    `${manifest.harness_label} session ${manifest.session_id} · ${manifest.project}`,
    `${manifest.entries.length} file${manifest.entries.length === 1 ? "" : "s"}: ${rolesLine(manifest.entries)}`,
    found,
  ];
  if (manifest.skipped.length > 0) lines.push(`Left out: ${manifest.skipped.map((s) => `${s.name} (${s.reason})`).join("; ")}.`);
  lines.push(manifest.carries === "bundle" ? "The sends carry every file above, as one bundle." : "The sends carry the session log; the other files go with a composed draft.");
  lines.push(`${manifest.sends.length} send${manifest.sends.length === 1 ? "" : "s"}, ${manifest.sends.map((s) => `${s.chunks.length} chunk${s.chunks.length === 1 ? "" : "s"}`).join(" and ")}. Nothing has been sent.`);
  return lines.join("\n");
}

export function main(argv = process.argv.slice(2)) {
  const { positional, flags } = parseArgs(argv);
  const [command, ...rest] = positional;
  if (!command || flags.help) return { code: 0, text: HELP };
  if (command === "list") {
    const limit = flags.limit ? Math.max(1, Math.min(200, Number.parseInt(flags.limit, 10) || 20)) : 20;
    const result = listSessions({ harness: flags.harness ?? "all", project: flags.project ?? null, limit });
    return { code: 0, text: flags.json ? JSON.stringify(result, null, 2) : printList(result) };
  }
  if (command === "bundle") {
    const [harness, id] = rest;
    if (!harness || !id) throw new UsageError("bundle needs a harness and a session id, from list.");
    if (flags.include.length > 0 && flags.repo.length === 0) throw new UsageError("--include needs the folder it is in, named with --repo.");
    const result = bundleSession({ harness, id, out: flags.out ?? null, withFileHistory: Boolean(flags["with-file-history"]), repos: flags.repo, includes: flags.include });
    return { code: 0, text: flags.json ? JSON.stringify({ folder: result.folder, manifest: result.manifest }, null, 2) : printBundle(result) };
  }
  throw new UsageError(`Unknown command "${command}". Use list or bundle.`);
}

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (invokedDirectly) {
  try {
    const { code, text } = main();
    process.stdout.write(`${text}\n`);
    process.exitCode = code;
  } catch (error) {
    // Only this script's own sentences reach the screen: never content, never a stack.
    const said = error instanceof UsageError || error instanceof RedactionError;
    process.stderr.write(`${said ? error.message : "Something went wrong reading that session. Nothing was bundled or sent."}\n`);
    process.exitCode = 1;
  }
}
