// AG-01: the sessions of a build a nested step can name as its teammate's own (`payload.teammate_session`, a session's key). PURE.

import { groupKey, shownGroups, type SessionGroup } from "./graph";

export const TEAMMATE_COPY = { session: (number: number, tool: string | null) => [`Session ${number}`, tool].filter(Boolean).join(" · ") } as const;

export const teammateSessions = (groups: readonly SessionGroup[]): { key: string; label: string }[] =>
  shownGroups(groups).map((group) => ({ key: groupKey(group), label: TEAMMATE_COPY.session(group.number, group.tool) }));
