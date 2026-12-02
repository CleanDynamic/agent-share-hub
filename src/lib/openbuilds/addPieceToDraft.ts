// Add to a draft for a piece that is not one step (CS-05 Part 3): a session, or a part's sessions.
//
// The rule is `attach.ts`'s: published work is read again from the published build (referenced by `build_id` plus `session_key`),
// and what lands in the draft is a copy whose tiles keep `source_ref` (`sessionCopyOf` writes it). A step goes through
// `addStepToDraft` as it did before.

import { addSessionCopy } from "@/lib/build/addSession";
import { sessionCopyOf } from "@/lib/build/fromLibrary";
import { currentSnapshotOf } from "@/lib/library/savedItems";
import { currentUserId } from "@/lib/social/types";

import type { StepToCopy } from "./addToDraft";
import { signedOut } from "./types";

/** What Add to a draft copies: a step (as before), a session, or the sessions of a part. */
export type PieceToCopy = StepToCopy | { kind: "session"; buildId: string; sessionKey: string } | { kind: "part"; buildId: string; sessionKeys: readonly string[] };

/** Put a published session, or every session of a part, at the end of the draft, as the signed-in reader. */
export async function addSessionsToDraft(draftId: string, buildId: string, sessionKeys: readonly string[]): Promise<void> {
  const copier = await currentUserId();
  if (!copier) throw signedOut("addSessionsToDraft");
  for (const key of sessionKeys) {
    const snapshot = await currentSnapshotOf({ kind: "session", buildId, ref: key });
    await addSessionCopy(draftId, sessionCopyOf({ id: "", ref: key, snapshot }, copier));
  }
}
