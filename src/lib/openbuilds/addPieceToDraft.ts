// Add to a draft for a piece that is not one step (CS-05 Part 3): a session, or a part's sessions.
//
// The rule is `attach.ts`'s: published work is read again from the published build (referenced by `build_id` plus `session_key`),
// and what lands in the draft is a copy whose tiles keep `source_ref` (`sessionCopyOf` writes it). A step goes through
// `addStepToDraft` as it did before.
//
// LP-04: a link of the published build (`making.links`) comes too when every part of it did: two sessions that ran beside each other,
// copied together, still did; a loop whose turns are all in the session still repeats. Any other link is left behind, whole.

import { addSessionCopy } from "@/lib/build/addSession";
import { addCopiedLinks, linksForCopy, type CameAlong } from "@/lib/build/buildLinkWrites";
import { getBuildHeader } from "@/lib/build/builds";
import { sessionCopyOf } from "@/lib/build/fromLibrary";
import { reportError } from "@/lib/errors/report";
import { currentSnapshotOf, type SessionSnapshot } from "@/lib/library/savedItems";
import { currentUserId } from "@/lib/social/types";

import type { StepToCopy } from "./addToDraft";
import { signedOut } from "./types";

/** What Add to a draft copies: a step (as before), a session, the sessions of a part, or (RP-05) a session's copy as it was shared. */
export type PieceToCopy = StepToCopy | { kind: "session_copy"; sessionKey: string | null; snapshot: Record<string, unknown> } | { kind: "session"; buildId: string; sessionKey: string } | { kind: "part"; buildId: string; sessionKeys: readonly string[] };

/** Put a published session, or every session of a part, at the end of the draft, as the signed-in reader. */
export async function addSessionsToDraft(draftId: string, buildId: string, sessionKeys: readonly string[]): Promise<void> {
  const copier = await currentUserId();
  if (!copier) throw signedOut("addSessionsToDraft");
  const sessions = new Map<string, string>();
  const steps = new Map<string, string>();
  for (const key of sessionKeys) {
    const snapshot = await currentSnapshotOf({ kind: "session", buildId, ref: key });
    const added = await addSessionCopy(draftId, sessionCopyOf({ id: "", ref: key, snapshot }, copier));
    sessions.set(key, added.sessionKey);
    promptIdsOf(snapshot, added.nodeIds?.length ?? 0).forEach((id, at) => steps.set(id, (added.nodeIds as string[])[at]));
  }
  await copyLinks(draftId, buildId, { node: (id) => steps.get(id) ?? null, session: (key) => sessions.get(key) ?? null });
}

/** RP-05: put a session's copy at the end of the draft, as it was shared. Its builder is credited, as a published session's is. */
export async function addSharedSessionToDraft(draftId: string, sessionKey: string | null, snapshot: Record<string, unknown>): Promise<void> {
  const copier = await currentUserId();
  if (!copier) throw signedOut("addSharedSessionToDraft");
  await addSessionCopy(draftId, sessionCopyOf({ id: "", ref: sessionKey, snapshot }, copier));
}

/** The published prompts a session's copy was made from, in the copy's order; none when they cannot be told one from another. */
function promptIdsOf(snapshot: object, copied: number): string[] {
  const { nodes } = snapshot as Partial<SessionSnapshot>;
  const prompts = (nodes ?? []).filter((node) => node.type === "prompt" && String(node.payload.text ?? "").trim());
  return prompts.length === copied ? prompts.map((node) => node.id) : [];
}

/** The links whose parts all came along. The pieces are already in the draft, so one that does not write is reported and nothing else fails. */
export async function copyLinks(draftId: string, buildId: string, came: CameAlong): Promise<void> {
  try {
    const source = await getBuildHeader(buildId);
    await addCopiedLinks(draftId, linksForCopy(source?.making, came, () => crypto.randomUUID()));
  } catch (error) {
    reportError(error, { source: "openbuilds", context: "copyLinks" });
  }
}
