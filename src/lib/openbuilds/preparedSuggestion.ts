// RE-16: a suggested edit a connected tool prepared, read and sent by its person, here in the browser.
//
// The tool writes a proposal of the kind `suggestion` (20270121120000_re16_suggestions.sql) and can never send one. The person
// opens it at /drafts/prepared/:id, reads the step in both versions as the suggestion viewer draws them, may change the reason,
// and presses Send suggestion. What is sent is the comment Suggest an edit makes: public.send_suggestion, once, under their rights.
//
// What a tool or another builder wrote is data: it is shown as text and nothing in it chooses what happens.

import { supabase } from "@/integrations/supabase/client";
import { getNodeTree } from "@/lib/build/nodes";
import { buildSteps } from "@/lib/build/graph";
import { suggestionItemOf, type SuggestionItem } from "@/lib/build/suggestionViewer";
import type { NodeTree } from "@/lib/build/types";
import { isMissingFunction } from "@/lib/making/makings";
import type { BuildComment } from "@/lib/social/types";
import { replacesMost, suggestionRefusal } from "@/lib/social/work";

import { PROPOSAL_COPY, type Proposal } from "./proposals";
import { PostError } from "./types";

/** Mirrors post_proposals_suggestion: the reason is the comment under the suggestion. */
export const SUGGESTION_REASON_MAX = 400;

export const PREPARED_SUGGESTION_COPY = {
  title: "Prepared suggestion",
  where: (build: string | null) => (build ? `A suggested edit of one step of ${build}. Everyone who can read the build can read it.` : "A suggested edit of one step of a build."),
  preparedBy: (tool: string | null) => `Prepared by ${tool ?? "a connected tool"}. The builder isn't told until you send it.`,
  expires: (when: string) => `Expires ${when}. After that it can no longer be sent.`,
  step: (number: string | null) => (number === null ? "Step" : `Step ${number}`),
  difference: "What it changes",
  changedSince: "The builder has changed this step since you started from it. Both changes are marked.",
  most: "This replaces most of the prompt. Read both.",
  gone: "This step isn't on a posted build any more, so there is nowhere to send it.",
  already: "Suggested on this step already",
  by: (handle: string | null, used: boolean) => `${handle ? `@${handle}` : "Someone"}${used ? ", used by the builder" : ""}`,
  reason: "Why, for the builder",
  send: "Send suggestion",
  sending: "Sending",
  changedFirst: "Save your changes before you send.",
  secret: "The reason holds something that looks like a key or a password. Take it out before you send.",
  sent: "This was sent.",
  open: "Open the suggestion",
  discardedState: "This was discarded. Nothing was sent.",
  expiredState: "This expired. Nothing was sent.",
  errors: {
    BGREV: "This changed since you opened it. Read it again before you send.",
    BGGON: "This was discarded or has expired. Nothing was sent.",
    BGNOF: "This step isn't on a posted build any more. Nothing was sent.",
    BGSAM: "The step says that already now. Nothing was sent.",
    other: "That didn't work. Nothing was sent. Try again.",
  },
} as const;

export interface PreparedSuggestion {
  build: { title: string | null; slug: string } | null;
  nodeId: string;
  /** The number the step shows on the build page. */
  number: string | null;
  /** Null when the step is gone or the build isn't there to read. */
  item: SuggestionItem | null;
  replacesMost: boolean;
  /** What the step has been suggested already, newest first. */
  already: Array<{ item: SuggestionItem; handle: string | null; used: boolean }>;
  /** The comment it became, once sent. */
  commentId: string | null;
}

type Answer<T> = PromiseLike<{ data: T | null; error: unknown }>;
type Chain = Answer<unknown> & Record<string, (...args: unknown[]) => Chain>;
export interface SuggestionClient {
  from: (table: string) => Chain;
  rpc: (fn: string, args: Record<string, unknown>) => Answer<unknown>;
}
const client = (): SuggestionClient => supabase as unknown as SuggestionClient;

const codeOf = (error: unknown): string | null => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : null;
};
const log = (what: string, error: unknown) => {
  // eslint-disable-next-line no-console -- a deliberate, structured log: a code only, never content
  console.error(`[Prepared suggestion] ${what}`, { code: codeOf(error) });
};

/** The suggestion as the viewer reads one: the comment it would be. */
const asComment = (id: string, buildId: string, nodeId: string, snapshot: Record<string, unknown>, body: string, more: Partial<BuildComment> = {}): BuildComment => ({
  id, buildId, nodeId, parentId: null, authorId: "", author: null, body, isHidden: false, createdAt: "", editedAt: null, workKind: "suggestion", snapshot, ...more,
});

const numberOf = (tree: NodeTree[], id: string): string | null => {
  const number = buildSteps(tree).find((step) => step.id === id)?.number;
  return number === undefined ? null : String(number);
};

/** What the page shows beside the proposal. The step's words come from the build as it is now. */
export async function readPreparedSuggestion(p: Proposal, db: SuggestionClient = client(), treeOf: (buildId: string) => Promise<NodeTree[]> = getNodeTree): Promise<PreparedSuggestion> {
  const found = await db.from("post_proposals").select("build_id, node_id, snapshot, posted_comment_id").eq("id", p.id).limit(1).maybeSingle();
  if (found.error || !found.data) {
    if (found.error) log("read failed", found.error);
    throw new Error(PROPOSAL_COPY.loadFailed);
  }
  const row = found.data as { build_id: string; node_id: string; snapshot: Record<string, unknown>; posted_comment_id: string | null };
  const [build, tree, there] = await Promise.all([
    db.from("builds").select("title, slug").eq("id", row.build_id).limit(1).maybeSingle(),
    treeOf(row.build_id),
    db.rpc("suggestions_on", { _build_id: row.build_id, _node_id: row.node_id }),
  ]);
  if (build.error) log("build read failed", build.error);
  if (there.error && !isMissingFunction(there.error)) log("suggestions read failed", there.error);
  const item = suggestionItemOf(asComment(p.id, row.build_id, row.node_id, row.snapshot, p.body), [], tree);
  const already = ((there.data ?? []) as Array<{ id: string; who: string | null; body: string; snapshot: Record<string, unknown>; used_at: string | null; created_at: string }>)
    .filter((one) => one.id !== row.posted_comment_id)
    .flatMap((one) => {
      const its = suggestionItemOf(asComment(one.id, row.build_id, row.node_id, one.snapshot, one.body, { usedAt: one.used_at, createdAt: one.created_at }), [], tree);
      return its ? [{ item: its, handle: one.who, used: one.used_at !== null }] : [];
    });
  return {
    build: (build.data as { title: string | null; slug: string } | null) ?? null,
    nodeId: row.node_id,
    number: item?.step ? numberOf(tree, item.step.id) : null,
    item: item?.step ? item : null,
    replacesMost: replacesMost(item?.versions?.was.payload.text ?? "", item?.versions?.suggestion.payload.text ?? ""),
    already,
    commentId: row.posted_comment_id,
  };
}

export function preparedSuggestionLine(error: unknown): string {
  const code = codeOf(error);
  const refused = suggestionRefusal(error);
  if (refused) return refused;
  const words = PREPARED_SUGGESTION_COPY.errors;
  return code && code in words ? words[code as keyof typeof words] : words.other;
}

/** Send the revision they read. The comment's id: the same one, asked again. */
export async function sendSuggestion(p: Pick<Proposal, "id" | "revision">, db: SuggestionClient = client()): Promise<string> {
  const { data, error } = await db.rpc("send_suggestion", { _id: p.id, _revision: p.revision });
  if (error || typeof data !== "string") {
    if (error) log("send failed", error);
    throw new PostError("sendSuggestion", preparedSuggestionLine(error), codeOf(error));
  }
  return data;
}
