// CM-02: a post or reply is checked for keys before it is written, so before anyone but its author can see it.
//
// `write()` in posts.ts calls `checkBeforeSending` with exactly what it is about to hand `create_post`: the words, and every attachment
// as the database will take it (a draft piece's copy included). The check is the `check-post` edge function, which reads the files
// itself. A key found, a file it can't finish reading, or a check that can't be reached each stop the write: nothing is created,
// and the window gets its content back with the words in `PostCheckError.lines`.
//
// Never a value in these words, nor in a log: a finding is "An Anthropic key in the attached step".

import { supabase } from "@/integrations/supabase/client";
import { PostError } from "./types";

export { PENDING_ID_PREFIX, isChecking } from "./pending";

/** RP-08: a build's comment is checked as a reply is, and is called a comment. */
type Checked = "post" | "reply" | "comment";

export const POST_CHECK_COPY = {
  /** Under the post and reply boxes, at 13 `--label`. */
  reminder: "Check for private data and material you don't have permission to share. Scanning can't find everything.",
  /** The author's own post or reply while the check runs. */
  checking: "Checking",
  /** The line before what was found. */
  blocked: (kind: Checked) => `Your ${kind} hasn't been shared. We found:`,
  /** The check itself could not finish: nothing was written. */
  failed: (kind: Checked) => `We couldn't finish checking your ${kind}. It hasn't been shared.`,
  tooQuick: "You're posting quickly. Try again in a little while.",
  footNote: "Checked for keys before anyone sees it",
} as const;

/** The check said no, or could not say. `lines` is what the window shows, one thing per line; `message` is the same in one string. */
export class PostCheckError extends PostError {
  readonly lines: string[];
  /** True when the check could not be finished (as against a finding). */
  readonly unfinished: boolean;

  constructor(operation: string, lines: string[], unfinished: boolean) {
    super(operation, lines.join(" "), null, null);
    this.name = "PostCheckError";
    this.lines = lines;
    this.unfinished = unfinished;
  }
}

interface CheckAnswer {
  ok?: boolean;
  found?: { message?: unknown }[];
  unchecked?: { message?: unknown }[];
}

const messagesOf = (entries: { message?: unknown }[] | undefined): string[] => (entries ?? []).flatMap((entry) => (typeof entry.message === "string" ? [entry.message] : []));
const unique = (lines: string[]): string[] => [...new Set(lines)];

/**
 * Ask `check-post`. Resolves when the post may be written; throws `PostCheckError` when it may not. Fails closed: an answer that is
 * not a clear "ok" is a refusal to write.
 */
export async function checkBeforeSending(
  operation: string,
  kind: Checked,
  text: string,
  attachments: readonly Record<string, unknown>[],
  fileNames: Readonly<Record<string, string>> = {},
): Promise<void> {
  const unfinished = () => new PostCheckError(operation, [POST_CHECK_COPY.failed(kind)], true);
  let answer: CheckAnswer | null = null;
  try {
    const response = await supabase.functions.invoke("check-post", { method: "POST", body: { kind: kind === "comment" ? "reply" : kind, text, attachments, names: fileNames } });
    if (response.error) {
      const context = (response.error as { context?: { status?: number } }).context;
      throw context?.status === 429 ? new PostCheckError(operation, [POST_CHECK_COPY.tooQuick], true) : unfinished();
    }
    answer = (response.data ?? null) as CheckAnswer | null;
  } catch (error) {
    throw error instanceof PostCheckError ? error : unfinished();
  }
  if (answer?.ok === true) return;
  if (!answer || answer.ok !== false) throw unfinished();

  // The function's own words for where it was: "your reply" is this comment.
  const found = unique(messagesOf(answer.found).map((message) => `${kind === "comment" ? message.replace(/ in your reply$/, " in your comment") : message}.`));
  const unchecked = unique(messagesOf(answer.unchecked));
  throw new PostCheckError(operation, [...(found.length ? [POST_CHECK_COPY.blocked(kind), ...found] : []), ...unchecked], found.length === 0);
}
