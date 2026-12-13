/* BP-06 Part 3 (BP README Decision 11): the light a pick draws on the steps.

   One place draws it: a style block that rings every tile a picked What you need row uses, in the List and on the Map (by
   `data-node-id`, which every card carries), and puts an inset ring on the head of every session that holds one. No tile knows about picking, and lighting opens nothing: a folded
   session shows the light on its head and stays folded, so the page never jumps. The rows light themselves (`rowLit`). */

import { useEffect, useMemo } from "react";

import type { NeedGroup, NeedRow } from "@/lib/build/readerSteps";
import { PICK_SESSION_RING, PICK_TILE_RING } from "../compose/detailsRecipes";
import { needKey } from "./needIcon";
import { useSharedSelection } from "./readerSelection";

export const PICK_COPY = {
  /** "Claude Code: 8 steps in 2 sessions". */
  lit: (title: string, steps: number, sessions: number): string =>
    `${title}: ${steps} ${steps === 1 ? "step" : "steps"}${sessions > 0 ? ` in ${sessions} ${sessions === 1 ? "session" : "sessions"}` : ""}`,
} as const;

/** A session as the light needs it: its key and every step and tile in it. */
export interface PickSession {
  key: string;
  stepIds: readonly string[];
}

/** The row picked, from every group of What you need. */
export const pickedRow = (need: readonly NeedGroup[], pick: string | null): NeedRow | null =>
  pick ? (need.flatMap((group) => group.rows).find((row) => needKey(row) === pick) ?? null) : null;

/** The sessions a row lights: a harness's own, otherwise every session that holds one of its steps. */
export function litSessions(row: NeedRow, sessions: readonly PickSession[]): string[] {
  if (row.sessions) return [...row.sessions];
  const ids = new Set(row.ids ?? []);
  return sessions.filter((session) => session.stepIds.some((id) => ids.has(id))).map((session) => session.key);
}

const quoted = (value: string): string => `"${value.replace(/["\\]/g, (c) => `\\${c}`)}"`;

/** The style block's rules for the lit tiles and session heads. Empty when nothing is lit. */
export function pickLightCss(ids: readonly string[], sessions: readonly string[]): string {
  const rules: string[] = [];
  if (ids.length > 0) rules.push(`${ids.map((id) => `[data-node-id=${quoted(id)}]`).join(", ")} { box-shadow: ${PICK_TILE_RING} !important; }`);
  if (sessions.length > 0) rules.push(`${sessions.map((key) => `[data-session-key=${quoted(key)}] [data-testid="session-head"]`).join(", ")} { box-shadow: ${PICK_SESSION_RING} !important; }`);
  return rules.join("\n");
}

/**
 * The light, the announcement and Escape. Drawn once by `StepsList`, under the page's selection; nothing where there is none.
 * `topIds` are the build's top-level steps, which the announcement counts.
 */
export function PickLight({ need, sessions, topIds, announce }: { need: readonly NeedGroup[]; sessions: readonly PickSession[]; topIds: ReadonlySet<string>; announce: (text: string) => void }) {
  const shared = useSharedSelection();
  const pick = shared?.pick ?? null;
  const row = useMemo(() => pickedRow(need, pick), [need, pick]);
  const ids = useMemo(() => row?.ids ?? [], [row]);
  const keys = useMemo(() => (row ? litSessions(row, sessions) : []), [row, sessions]);

  /* Say what lit, once per pick. */
  useEffect(() => {
    if (row) announce(PICK_COPY.lit(row.title, ids.filter((id) => topIds.has(id)).length, keys.length));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pick]);

  /* Escape lets go of the pick, a row's or a step's. A window takes its own Escape first: with one open, nothing here changes. */
  const selectedId = shared?.selectedId ?? null;
  const setPick = shared?.setPick;
  const select = shared?.select;
  useEffect(() => {
    if (!pick && !selectedId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || document.querySelector('[role="dialog"]')) return;
      setPick?.(null);
      select?.(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [pick, selectedId, setPick, select]);

  const css = pickLightCss(ids, keys);
  return css ? <style data-testid="pick-light">{css}</style> : null;
}
