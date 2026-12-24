/* LP-03: the step where work came together. PURE, and worked out: a join is an ordinary step whose inputs come from more than one session,
   or from two or more members of one group. Nothing stores that a step is one, and its kind stays what happened. */

import type { BuildLink } from "./buildLinks";
import { groupKey, type SessionGroup, type Step } from "./graph";
import { inputSessionsOf, joinedSessionsOf, pieceOf, tabOfUse, type EdgeContext } from "./stepEdges";

export const JOIN_COPY = {
  cameTogetherIn: "Came together in",
  /** The label when there is no step to name. */
  where: "Where it came together",
  notRecorded: "Not recorded",
  notApplicable: "Not applicable",
} as const;

/** The groups whose members' work a later step can bring together. A loop's turns and a wait follow each other. */
const SIDE_BY_SIDE: readonly string[] = ["parallel", "each", "combines"];

/** The link two or more of whose steps or agents this step takes in, if there is one. */
function memberLinkOf(step: Step, ctx: EdgeContext, links: readonly BuildLink[]): BuildLink | undefined {
  const from = new Set(step.uses.flatMap((use) => {
    const tab = tabOfUse(use, step, ctx);
    return tab ? [tab.maker?.id ?? pieceOf(ctx, use.node_id)?.stepId ?? use.node_id] : [];
  }));
  return links.find((link) => SIDE_BY_SIDE.includes(link.kind) && new Set(link.parts.flatMap((part) => ((part.type === "step" || part.type === "agent") && from.has(part.node) ? [part.node] : []))).size > 1);
}

/** The sessions whose work a step brought together; null for a step that is no join. */
export function joinOf(step: Step, ctx: EdgeContext, links: readonly BuildLink[] = []): SessionGroup[] | null {
  const joined = joinedSessionsOf(step, ctx);
  if (joined.size > 0) return [...new Set(joined.values())];
  return memberLinkOf(step, ctx, links) ? [...new Set(inputSessionsOf(step, ctx).values())] : null;
}

/** Where a session's work came together: the steps, in order, or what is said when there is none. */
export type CameTogether = { steps: Step[] } | { said: "not_recorded" | "not_applicable" };

/**
 * For one session's window. The steps whose inputs hold its work come first. The step a group names counts only where its own inputs name no
 * session: work that was not used stays home, and is never said to have been. A session that ran beside no other has nothing to say.
 */
export function cameTogetherOf(group: SessionGroup, ctx: EdgeContext, links: readonly BuildLink[]): CameTogether | null {
  const key = groupKey(group);
  const steps = ctx.steps.filter((step) => joinOf(step, ctx, links)?.includes(group));
  if (steps.length > 0) return { steps };
  const beside = links.filter((link) => link.kind === "parallel" && link.parts.some((part) => part.type === "session" && part.key === key));
  const named = beside.flatMap((link) => {
    const id = typeof link.joinedIn === "object" ? link.joinedIn.node : null;
    const step = id ? ctx.steps.find((one) => one.id === id || one.id === pieceOf(ctx, id)?.stepId) : undefined;
    return step && inputSessionsOf(step, ctx).size === 0 ? [step] : [];
  });
  if (named.length > 0) return { steps: [...new Set(named)] };
  if (beside.some((link) => link.joinedIn === "not_applicable")) return { said: "not_applicable" };
  return beside.length > 0 || (group.extras?.parallelWith?.length ?? 0) > 0 ? { said: "not_recorded" } : null;
}

/** The sessions one ran beside, itself among them, in build order: what its own facts say (LP-01) and what a group says. Empty when it ran beside none. */
export function besideSession(group: SessionGroup, groups: readonly SessionGroup[], links: readonly BuildLink[]): SessionGroup[] {
  const key = groupKey(group);
  const keys = new Set([key, ...(group.extras?.parallelWith ?? [])]);
  for (const link of links) {
    const members = link.kind === "parallel" ? link.parts.flatMap((part) => (part.type === "session" ? [part.key] : [])) : [];
    if (members.includes(key)) members.forEach((member) => keys.add(member));
  }
  const beside = groups.filter((one) => keys.has(groupKey(one)));
  return beside.length > 1 ? beside : [];
}

/**
 * The order "What did you bring together?" lists the build's sessions in, for a step about to be added to `session`. First the sessions its
 * own ran beside, itself among them, in build order; for a session that ran beside none, the nearest earlier ones that ran beside each
 * other and whose work has not all come together yet. Then every other session, newest first. It only orders them: the builder says which.
 */
export function sessionsToBringTogether(session: SessionGroup | undefined, ctx: EdgeContext, links: readonly BuildLink[]): SessionGroup[] {
  const groups = ctx.groups ?? [];
  const waits = (one: SessionGroup): boolean => {
    const together = cameTogetherOf(one, ctx, links);
    return together !== null && "said" in together && together.said === "not_recorded";
  };
  const own = session ? besideSession(session, groups, links) : [];
  const newestFirst = [...groups].reverse();
  const earlier = newestFirst.slice(session ? newestFirst.indexOf(session) + 1 : 0);
  const first = own.length > 0 ? own : (earlier.map((one) => besideSession(one, groups, links)).find((beside) => beside.some(waits)) ?? []);
  return [...first, ...newestFirst.filter((one) => !first.includes(one))];
}
