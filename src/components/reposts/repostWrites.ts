// RP-03: what the provider at the root needs once something is pressed, in one download of its own.
import { reportError } from "@/lib/errors/report";
import { PostCheckError } from "@/lib/openbuilds/postCheck";
import { resolveMentionIds } from "@/lib/openbuilds/spacesFeed";
import { REPOST_COPY } from "@/lib/reposts/copy";
import type { Written } from "@/lib/reposts/draft";
import { sayOf } from "@/lib/reposts/say";
import { createRepost } from "@/lib/reposts/writes";

export { toast } from "sonner";
export { sayOf } from "@/lib/reposts/say";
export { deleteOwnPost, toggleRepost } from "@/lib/reposts/writes";

/** RP-04: post the words over what was chosen, with the writer's own work after them (RP-05). Answers the new post's id. */
export async function postWords(written: Written, seenSteps: number | null): Promise<string> {
  const body = written.words.trim();
  return createRepost({ clientId: written.clientId, target: written.target, seenSteps, posts: [{ body, mentionIds: await resolveMentionIds(body), attachments: written.own.map((piece) => piece.input) }] });
}

/** RP-04: why it didn't post, for the window that has the words back: the check's own lines, the database's own refusal, or that it failed. */
export function whyNot(error: unknown): string {
  if (error instanceof PostCheckError) {
    // The kinds only are reported: the check's lines say what was found, never the thing itself, and neither do we.
    reportError(new Error(error.unfinished ? "repost check unfinished" : "repost check found something"), { source: "openbuilds", context: "checkPost" });
    return error.lines.join("\n");
  }
  reportError(error, { source: "openbuilds", context: "createRepost" });
  return sayOf(error) ?? REPOST_COPY.failed;
}
