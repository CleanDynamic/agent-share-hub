// =============================================================================
// check-post: the order of things (CM-02)
// =============================================================================
// Pure TypeScript, no Deno API, so Vitest can load it. index.ts reads the caller and the bucket; this decides.
//
//   body  { kind: "post" | "reply", text, attachments: [create_post's attachment payloads], names: { <media path>: <file name> } }
//   200   { ok: true }
//         { ok: false, found: [{ kind, message }], unchecked: [{ message }] }
//
// WHAT IT CHECKS. The text; every attached snapshot (a draft piece copied at send time, a step written in a reply, a suggested edit),
// every string in it; every file's name; and each file the caller uploaded, by reading it (files.ts).
//
// WHAT IT NEVER DOES. It never calls a provider to ask whether a key works. It never returns, logs or stores a value, a fragment of
// one, or where in the text it was: a finding is a kind and the place's name ("An API key in the attached step"). A file's own name
// is said only when the name itself is clean. This module has no console call at all; index.ts logs a status and counts.
//
// A CALLER CANNOT SKIP A FILE. A media path is read from `entries/<caller's id>/` and from nowhere else; a path under any other prefix,
// or one that cannot be read, is "can't check", and a post that holds one is not written.

import { redactSecrets } from "../_shared/redact/index.ts";
import { checkFile, scanText, stringsOf } from "./files.ts";

export const CHECK_POST_COPY = {
  /** A file that could not be read to the end: encrypted, an archive, too large, or not there. */
  unchecked: "We couldn't finish checking this file. It hasn't been shared.",
  /** The check itself failed, so nothing was written (the browser says it when the function can't be reached; the function says it for a bad body). */
  failed: "We couldn't finish checking your post. It hasn't been shared.",
  tooQuick: "You're checking a lot of posts. Try again in a little while.",
  signIn: "Sign in to post.",
  found: (what: string, where: string): string => `${what} in ${where}`,
  places: {
    post: "your post",
    reply: "your reply",
    step: "the attached step",
    session: "the attached session",
    part: "the attached part",
    build: "the attached build",
    suggestion: "the suggested edit",
    fileName: "the name of an attached file",
    media: "an attached file",
  },
} as const;

/** What a kind of key is, in words that follow "An" or "A". Never the value. */
export const KIND_WORDS: Readonly<Record<string, string>> = {
  private_key_block: "A private key",
  anthropic_key: "An Anthropic API key",
  openai_key: "An OpenAI API key",
  github_token: "A GitHub token",
  aws_access_key: "An AWS access key",
  google_api_key: "A Google API key",
  stripe_key: "A Stripe key",
  slack_token: "A Slack token",
  supabase_secret_key: "A Supabase secret key",
  service_role_jwt: "A Supabase service role key",
  database_url: "A database address with a password",
  bearer_token: "A bearer token",
  generic_assignment: "A password, token or key set in a line",
};
const wordsOf = (kind: string): string => KIND_WORDS[kind] ?? "A key or token";

/** The most any one call reads: a post is words and a handful of pieces. */
export const LIMITS = { textChars: 1_000_000, attachments: 20, snapshotBytes: 512 * 1024, nameChars: 255 } as const;

export interface Finding {
  /** The kind from the scanner (`anthropic_key`), for the log's count and the tests. Never shown on its own. */
  kind: string;
  message: string;
}

export interface CheckDeps {
  /** The caller's id from the verified token. */
  callerId: string;
  /** The bytes of an object in the bucket, or null when it cannot be read. */
  readFile: (path: string) => Promise<Uint8Array | null>;
  /** False once the caller has used their calls for the hour. */
  withinLimit: () => Promise<boolean>;
}

export type CheckReply =
  | { status: 200; body: { ok: true } | { ok: false; found: Finding[]; unchecked: { message: string }[] } }
  | { status: 400 | 429; body: { error: string } };

interface AttachmentIn {
  kind?: unknown;
  snapshot?: unknown;
  media_path?: unknown;
  media_kind?: unknown;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** The kinds of key in a plain text. */
const kindsIn = (text: string): string[] => redactSecrets(text).findings.map((finding) => finding.kind);

function placeOf(attachment: AttachmentIn): string {
  const snapshot = isObject(attachment.snapshot) ? attachment.snapshot : null;
  if (snapshot?.suggestion === true) return CHECK_POST_COPY.places.suggestion;
  switch (attachment.kind) {
    case "step":
      return CHECK_POST_COPY.places.step;
    case "session":
      return CHECK_POST_COPY.places.session;
    case "part":
      return CHECK_POST_COPY.places.part;
    case "build":
      return CHECK_POST_COPY.places.build;
    default:
      return CHECK_POST_COPY.places.media;
  }
}

/** A path the caller may have read: the prefix is theirs, and nothing climbs out of it. */
export const ownsPath = (callerId: string, path: string): boolean => path.startsWith(`entries/${callerId}/`) && !path.includes("..") && !path.includes("//");

export async function checkPost(body: unknown, deps: CheckDeps): Promise<CheckReply> {
  if (!isObject(body)) return { status: 400, body: { error: CHECK_POST_COPY.failed } };
  const kind = body.kind === "reply" ? "reply" : body.kind === "post" ? "post" : null;
  const text = typeof body.text === "string" ? body.text : body.text === undefined ? "" : null;
  const attachments = Array.isArray(body.attachments) ? (body.attachments as AttachmentIn[]) : body.attachments === undefined ? [] : null;
  const names = isObject(body.names) ? body.names : {};
  if (!kind || text === null || attachments === null) return { status: 400, body: { error: CHECK_POST_COPY.failed } };
  if (text.length > LIMITS.textChars || attachments.length > LIMITS.attachments) return { status: 400, body: { error: CHECK_POST_COPY.failed } };
  if (!(await deps.withinLimit())) return { status: 429, body: { error: CHECK_POST_COPY.tooQuick } };

  const found: Finding[] = [];
  const unchecked: { message: string }[] = [];
  const seen = new Set<string>();
  const add = (kindFound: string, where: string) => {
    const message = CHECK_POST_COPY.found(wordsOf(kindFound), where);
    if (seen.has(message)) return;
    seen.add(message);
    found.push({ kind: kindFound, message });
  };

  // The words.
  for (const kindFound of scanText(text)) add(kindFound, CHECK_POST_COPY.places[kind]);

  for (const attachment of attachments) {
    if (!isObject(attachment)) {
      unchecked.push({ message: CHECK_POST_COPY.unchecked });
      continue;
    }

    // A copy of a draft piece, or a suggested edit: every string in it.
    if (attachment.snapshot !== undefined && attachment.snapshot !== null) {
      const place = placeOf(attachment);
      let big = false;
      try {
        big = JSON.stringify(attachment.snapshot).length > LIMITS.snapshotBytes;
      } catch {
        big = true;
      }
      if (big) unchecked.push({ message: CHECK_POST_COPY.unchecked });
      else for (const piece of stringsOf(attachment.snapshot)) for (const kindFound of kindsIn(piece)) add(kindFound, place);
    }

    // A file: its name, then what is in it.
    if (typeof attachment.media_path === "string") {
      const path = attachment.media_path;
      const given = names[path];
      const name = typeof given === "string" ? given.slice(0, LIMITS.nameChars) : path.slice(path.lastIndexOf("/") + 1);
      const nameKinds = scanText(name);
      for (const kindFound of nameKinds) add(kindFound, CHECK_POST_COPY.places.fileName);

      const bytes = ownsPath(deps.callerId, path) ? await deps.readFile(path) : null;
      if (!bytes) {
        unchecked.push({ message: CHECK_POST_COPY.unchecked });
        continue;
      }
      const mediaKind = typeof attachment.media_kind === "string" ? attachment.media_kind : null;
      const result = await checkFile(name, mediaKind, bytes);
      if (result.status === "unchecked") {
        unchecked.push({ message: CHECK_POST_COPY.unchecked });
        continue;
      }
      // Said by the file's name only when the name is clean.
      const label = nameKinds.length > 0 ? CHECK_POST_COPY.places.media : `the file ${name}`;
      for (const hit of result.found) add(hit.kind, hit.in === "metadata" ? `the details saved inside ${label}` : label);
    }
  }

  if (found.length === 0 && unchecked.length === 0) return { status: 200, body: { ok: true } };
  return { status: 200, body: { ok: false, found, unchecked } };
}
