/* RE-08: what the builder kept back on OpenBuilds, in the browser. PURE. Its reason names the piece, so Show can put it back and no
 * tool can: a detail kept back this way stays so until the builder says otherwise. */
import type { Detail } from "./types.ts";

const KEPT_HERE = "Kept back by the builder on OpenBuilds: ";

export const keptHereWhy = (piece: string): string => KEPT_HERE + piece;

/** The piece a detail was kept back with, when the builder did it on OpenBuilds. */
export function keptHere(detail: Pick<Detail, "home">): string | null {
  const { home } = detail;
  return home?.how === "kept_back" && home.why?.startsWith(KEPT_HERE) ? home.why.slice(KEPT_HERE.length) : null;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/** Pieces the builder kept back that a document still holds, by key. A step is never one: only what it carries can be kept back. */
export function keptButThere(details: ReadonlyArray<Pick<Detail, "home">>, document: unknown): string[] {
  const kept = new Set(details.flatMap((detail) => keptHere(detail) ?? []));
  if (kept.size === 0 || !isObj(document)) return [];
  const steps = new Set<unknown>();
  for (const session of Array.isArray(document.sessions) ? document.sessions.filter(isObj) : []) {
    for (const step of Array.isArray(session.steps) ? session.steps.filter(isObj) : []) steps.add(step.key);
  }
  const found = new Set<string>();
  const look = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(look);
    else if (isObj(value)) {
      if (typeof value.key === "string" && kept.has(value.key) && !steps.has(value.key)) found.add(value.key);
      Object.values(value).forEach(look);
    }
  };
  look(document);
  return [...found];
}
