/* TR-04: a session's branch as an input. A step that joins sessions takes in the branch another session worked on. It is stored as every
   input is, by id: `{ kind: "branch", node_id: <the session's key> }`; the name is the session's own fact (`ownCopy`), read when it is
   drawn, so renaming the branch renames it everywhere it is taken in. PURE. */

import { groupKey, type SessionGroup, type Use } from "./graph";

/** The branch a session worked on, as its facts say it; null when they do not. */
export const branchOf = (group: Pick<SessionGroup, "extras">): string | null => group.extras?.ownCopy?.trim() || null;

export const branchUse = (group: Pick<SessionGroup, "key" | "sessionId" | "number">): Use => ({ kind: "branch", node_id: groupKey(group) });

/** Each session's branch by the session's key: the names an input that is a branch is drawn by. */
export function branchNamesOf(groups: readonly SessionGroup[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const group of groups) {
    const name = branchOf(group);
    if (name) out[groupKey(group)] = name;
  }
  return out;
}
