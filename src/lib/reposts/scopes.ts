// RP-03: what one press can repost: the thing, and everything that holds it. A step can be its session or its whole build; a session its
// build; a build only itself. A post can be itself, or what its words are about (RP-04 passes that as `about`).

import type { SessionGroup } from "@/lib/build/graph";
import { REPOST_COPY } from "./copy";
import { targetKey, type RepostTarget } from "./types";

/** What the page knows of the build, for the one line each choice has. */
export interface ScopeView {
  steps: readonly { step: { id: string; number: string }; title: string }[];
  map: { groups?: readonly SessionGroup[] };
}

export interface Scope {
  target: RepostTarget;
  name: string;
  /** Null until the build is read. */
  line: string | null;
}

/** RP-09: how many steps a session has: the ones the List numbers. The window sends this when a session is reposted with words, and its card, the choice of it and "5 steps now" say it, so the count that was sent and the live one can't be counted two ways. */
export const sessionSteps = (group: Pick<SessionGroup, "stepNumbers">): number => group.stepNumbers.length;

type Work = Exclude<RepostTarget, { kind: "post" }>;

const keyOf = (group: SessionGroup): string => group.key ?? "";
const shown = (view: ScopeView | null): SessionGroup[] => (view?.map.groups ?? []).filter((group) => !group.implicit && sessionSteps(group) > 0);

function sessionHolding(view: ScopeView | null, number: string | undefined): SessionGroup | null {
  const top = number?.split(".")[0];
  return top ? (shown(view).find((group) => group.stepNumbers.includes(top)) ?? null) : null;
}

function above(work: Work, view: ScopeView | null, number: (id: string) => { number: string; title: string } | null): Scope[] {
  const sessions = shown(view);
  const build: Scope = { target: { kind: "build", buildId: work.buildId }, name: REPOST_COPY.what.build, line: view ? REPOST_COPY.whatLine.build(sessions.length, view.steps.length) : null };
  const session = (group: SessionGroup): Scope => ({ target: { kind: "session", buildId: work.buildId, sessionKey: keyOf(group) }, name: REPOST_COPY.what.session, line: REPOST_COPY.whatLine.session(group.number, sessionSteps(group)) });
  if (work.kind === "build") return [build];
  if (work.kind === "session") {
    const group = sessions.find((one) => keyOf(one) === work.sessionKey);
    return [group ? session(group) : { target: work, name: REPOST_COPY.what.session, line: null }, build];
  }
  const step = number(work.nodeId);
  const group = sessionHolding(view, step?.number);
  return [{ target: work, name: REPOST_COPY.what.step, line: step ? REPOST_COPY.whatLine.step(step.number, step.title) : null }, ...(group && keyOf(group) ? [session(group)] : []), build];
}

/**
 * The choices, the narrowest first. `about` is the work a post's words are about; a post with none is only itself. `find` names a step
 * that isn't one of the build's own (a piece inside one).
 */
export function scopesOf(target: RepostTarget, view: ScopeView | null, about: Work | null = null, find?: (id: string) => { number: string; title: string } | null): Scope[] {
  const number = (id: string) => {
    const top = view?.steps.find((entry) => entry.step.id === id);
    return top ? { number: top.step.number, title: top.title } : (find?.(id) ?? null);
  };
  if (target.kind !== "post") return above(target, view, number);
  const own: Scope = { target, name: about ? REPOST_COPY.what.post : REPOST_COPY.what.alone, line: about ? REPOST_COPY.whatLine.post : null };
  return about ? [own, ...above(about, view, number)] : [own];
}

export const sameTarget = (a: RepostTarget, b: RepostTarget): boolean => targetKey(a) === targetKey(b);
