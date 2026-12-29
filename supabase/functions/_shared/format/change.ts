// =============================================================================
// openbuilds-build: changes to a draft written in parts (RE-06)
// =============================================================================
// openbuilds_update_draft's changes, twice over. First to the draft as a
// document (documentOf), so the server checks the whole it will be by the same
// rules as one send. Then as the rows public.update_composed_draft applies, read
// from draftOf of that same whole, so a draft made in five stages is the draft
// made in one.
//
// The four changes that were here before (replace, remove, set_title,
// set_description) keep patchesOf's rows.
//
// PURE. No I/O.
// =============================================================================

import { type CheckResult, checkBuild, type Finding } from "./check.ts";
import { documentOf, type DraftState } from "./document.ts";
import { type DraftNode, type DraftNotes, draftOf, type DraftPatch, type DraftPatchIn, patchesOf, type Skipped, type TypeKnown, type ValueOrigin } from "./draft.ts";
import type { Json } from "./validate.ts";

type Obj = Record<string, Json>;
const isObj = (value: unknown): value is Obj => typeof value === "object" && value !== null && !Array.isArray(value);
const list = (value: unknown): Json[] => (Array.isArray(value) ? value : []);
const keyOf = (value: unknown): string | null => (isObj(value) && typeof value.key === "string" && value.key !== "" ? value.key : null);

/** What changes the draft, as update_draft takes it. `after` is a key, or null for first; left out, it goes last. */
export type DraftChangeIn =
  | DraftPatchIn
  | { op: "add_part"; part?: Json }
  | { op: "add_session"; session?: Json; into?: string; after?: string | null }
  | { op: "add_step"; step?: Json; into?: string; after?: string | null }
  | { op: "add_piece"; piece?: Json; into?: string }
  | { op: "add_link"; link?: Json }
  | { op: "set_result"; result?: Json }
  | { op: "move_step"; key?: string; into?: string; after?: string | null }
  | { op: "set_gaps"; gaps?: Json }
  | { op: "set_classification"; classification?: Json };

/** The changes only RE-06's migration knows. */
export const ADDS: ReadonlySet<string> = new Set(["add_part", "add_session", "add_step", "add_piece", "add_link", "set_result", "move_step", "set_gaps", "set_classification"]);

type NewNode = Omit<DraftNode, "uses"> & { rebuilt?: true; ai_written?: true };
type NewEvent = { step: string; kind: string; text: string };

/** A change as the database applies it. */
export type DraftChange =
  | (DraftPatch & { ai_written?: boolean })
  | { op: "add_part"; key: string; name: string }
  | { op: "add_session"; key: string; after?: string | null; meta: Obj; part?: string; nodes: NewNode[]; events: NewEvent[] }
  | { op: "add_nodes"; session: string; after?: string | null; nodes: NewNode[]; events: NewEvent[] }
  | { op: "add_nodes"; step: string; nodes: NewNode[] }
  | { op: "add_use"; key: string; use: { kind: string; key: string } }
  | { op: "propose_link"; link: Obj }
  | { op: "set_result"; payload: Obj; values: Record<string, ValueOrigin>; live_url: string | null }
  | { op: "move_step"; key: string; session: string; after?: string | null }
  | { op: "set_gaps"; gaps: { where: string | null; text: string }[] }
  | { op: "set_classification"; classification: Obj }
  | { op: "record"; counts: Json; by_key: Record<string, DraftNotes>; skipped: Skipped[]; secrets: { kind: string; count: number }[]; made_with: string[] }
  | { op: "writing"; value: false };

/** Why a change can't be made. */
export type Refusal = "unread" | "key" | "taken";

export interface Changed {
  /** The changes that can't be made, by index. With any, nothing else here is to be used. */
  refused: { index: number; why: Refusal }[];
  /** Errors the changes would bring in. What was wrong already is not one of them. */
  errors: Finding[];
  /** The draft as it would be, checked. */
  after: Obj;
  checked: CheckResult;
  rows: DraftChange[];
  /** Kinds the site doesn't hold, among what was added. */
  skipped: Skipped[];
}

/** Every key a session or step holds, its own included. */
function keysIn(value: Json): string[] {
  if (!isObj(value)) return [];
  const own = keyOf(value);
  return [...(own === null ? [] : [own]), ...["setup", "steps", "pieces"].flatMap((name) => list(value[name]).flatMap(keysIn))];
}

/** A finding's path by the keys of what it names, since a place in a list moves when something is added. */
function named(document: Obj, path: string): string {
  let at: Json | undefined = document;
  return path.split("/").map((part, i) => {
    if (i === 0) return part;
    at = Array.isArray(at) ? at[Number(part)] : isObj(at) ? at[part] : undefined;
    return (isObj(at) && (keyOf(at) ?? (typeof at.id === "string" ? at.id : null))) || part;
  }).join("/");
}

/**
 * The draft's counts with the change's own difference added. Read back, a session's model or date no longer says how it
 * was known, so counting the whole again would call a value read from a file something the builder said.
 */
function counted(was: Json | undefined, before: Json, after: Json): Json {
  if (typeof after === "number") return typeof was === "number" && typeof before === "number" ? Math.max(0, was + after - before) : after;
  if (!isObj(after)) return after;
  return Object.fromEntries(Object.entries(after).map(([name, value]) => [name, counted(isObj(was) ? was[name] : undefined, isObj(before) ? before[name] : 0, value)]));
}

/** The changes made to the document, in order. */
function applied(document: Obj, changes: DraftChangeIn[]): { after: Obj; refused: Changed["refused"] } {
  const doc = structuredClone(document);
  const refused: Changed["refused"] = [];
  const sessions = () => list(doc.sessions).filter(isObj);
  const steps = (session: Obj) => session.steps as Obj[];
  const holderOf = (key: string): { in: Json[]; at: number; session: Obj; step: Obj | null } | null => {
    for (const session of sessions()) {
      const at = steps(session).findIndex((step) => step.key === key);
      if (at >= 0) return { in: steps(session), at, session, step: null };
      for (const step of steps(session)) {
        const p = list(step.pieces).findIndex((piece) => keyOf(piece) === key);
        if (p >= 0) return { in: step.pieces as Json[], at: p, session, step };
      }
      for (const held of ["pieces", "setup"]) {
        const p = list(session[held]).findIndex((piece) => keyOf(piece) === key);
        if (p >= 0) return { in: session[held] as Json[], at: p, session, step: null };
      }
    }
    return null;
  };
  const taken = (key: string) => sessions().some((session) => keysIn(session).includes(key));
  /** `after` in a list of things with keys: where to put one more. -1 when it names nothing here. */
  const place = (items: Json[], after: string | null | undefined): number => (after === undefined ? items.length : after === null ? 0 : items.findIndex((item) => keyOf(item) === after) + 1 || -1);
  const ready = (session: Obj): Obj => ({
    ...session,
    ...(Array.isArray(session.setup) && { setup: session.setup.map((item, i) => (isObj(item) && keyOf(item) === null ? { ...item, key: `${session.key}:setup:${i}` } : item)) }),
    steps: list(session.steps).map((step) => (isObj(step) ? { ...step, pieces: list(step.pieces) } : step)),
  });

  changes.forEach((change, index) => {
    const no = (why: Refusal) => void refused.push({ index, why });
    switch (change.op) {
      case "set_title":
      case "set_description":
        doc[change.op === "set_title" ? "title" : "description"] = change.value;
        return;
      case "remove":
      case "replace": {
        const found = change.key ? holderOf(change.key) : null;
        if (!found) return no("key");
        const old = found.in[found.at] as Obj;
        if (change.op === "remove") {
          found.in.splice(found.at, 1);
          doc.links = list(doc.links).filter((link) => !isObj(link) || (link.from !== change.key && link.to !== change.key));
          // What it brought back stays, on its session, as the database leaves it.
          const left = list(old.pieces).filter((piece) => isObj(piece) && piece.role === "came_back").map((piece) => ({ ...(piece as Obj), producing_step: "not_recorded" }));
          if (left.length > 0) found.session.pieces = [...list(found.session.pieces), ...left];
          return;
        }
        const put = isObj(change.step) ? change.step : isObj(change.piece) ? change.piece : null;
        if (!put) return no("unread");
        // Where it sits, what it holds and what happened there stay.
        const stays = Object.fromEntries(["key", "pieces", "events", "tried_with", "role", "order", "producing_step"].filter((name) => name in old).map((name) => [name, old[name]]));
        const { pieces: _p, events: _e, tried_with: _t, role: _r, order: _o, producing_step: _s, ...content } = put;
        found.in[found.at] = { ...content, ...stays };
        return;
      }
      case "add_part": {
        const key = keyOf(change.part);
        if (key === null || !isObj(change.part) || !isObj(change.part.name)) return no("unread");
        if (list(doc.parts).some((part) => keyOf(part) === key)) return no("taken");
        doc.parts = [...list(doc.parts), { key, name: change.part.name, sessions: [] }];
        return;
      }
      case "add_session": {
        const key = keyOf(change.session);
        if (key === null || !isObj(change.session)) return no("unread");
        const session = ready(change.session);
        if (keysIn(session).some(taken)) return no("taken");
        const at = place(list(doc.sessions), change.after);
        const part = change.into === undefined ? null : list(doc.parts).find((one) => keyOf(one) === change.into);
        if (at < 0 || part === undefined) return no("key");
        (doc.sessions as Json[]).splice(at, 0, session);
        if (isObj(part)) part.sessions = [...list(part.sessions), key];
        return;
      }
      case "add_step":
      case "move_step": {
        const moving = change.op === "move_step" ? (change.key ? holderOf(change.key) : null) : null;
        if (change.op === "move_step" && (!moving || moving.step !== null || moving.in !== moving.session.steps)) return no("key");
        const session = change.into === undefined && moving ? moving.session : sessions().find((one) => one.key === change.into);
        if (!session) return no("key");
        let step: Obj;
        if (change.op === "add_step") {
          if (keyOf(change.step) === null || !isObj(change.step)) return no("unread");
          step = { ...change.step, pieces: list(change.step.pieces) };
          if (keysIn(step).some(taken)) return no("taken");
        } else {
          if (change.after === change.key) return no("key");
          [step] = (moving as { in: Json[] }).in.splice((moving as { at: number }).at, 1) as Obj[];
        }
        const at = place(steps(session), change.after);
        if (at < 0) return no("key");
        steps(session).splice(at, 0, step);
        return;
      }
      case "add_piece": {
        const key = keyOf(change.piece);
        if (key === null || !isObj(change.piece)) return no("unread");
        if (taken(key)) return no("taken");
        const step = change.into === undefined ? undefined : sessions().flatMap(steps).find((one) => one.key === change.into);
        if (!step) return no("key");
        (step.pieces as Json[]).push(change.piece);
        return;
      }
      case "add_link":
        if (!isObj(change.link)) return no("unread");
        doc.links = [...list(doc.links), change.link];
        return;
      case "set_result":
        if (!isObj(change.result)) return no("unread");
        doc.result = change.result;
        return;
      case "set_gaps":
        if (!Array.isArray(change.gaps)) return no("unread");
        doc.gaps = change.gaps;
        return;
      case "set_classification":
        if (!isObj(change.classification)) return no("unread");
        doc.classification = change.classification;
        return;
      default:
        return no("unread");
    }
  });
  if (list(doc.links).length === 0) delete doc.links;
  return { after: doc, refused };
}

/** The changes to a stored draft: what it would be, what is wrong with it that wasn't, and the rows that make it so. */
export function changeDraft(state: DraftState, changes: DraftChangeIn[], known: TypeKnown = () => true, secrets: { kind: string; count: number }[] = []): Changed {
  const before = documentOf(state);
  const { after, refused } = applied(before.document, changes);
  const most = { chars: Number.MAX_SAFE_INTEGER };
  const checked = checkBuild(after, most);
  const stood = checkBuild(before.document, most);
  const was = new Set(stood.errors.map((e) => `${e.code} ${named(before.document, e.path)}`));
  const errors = checked.errors.map((e) => ({ ...e, path: named(after, e.path) })).filter((e) => !was.has(`${e.code} ${e.path}`));

  const old = patchesOf(changes.map((change) => (ADDS.has(change.op) ? { op: "remove", key: "" } : (change as DraftPatchIn))), known);
  for (const index of old.refused) if (!refused.some((one) => one.index === index)) refused.push({ index, why: "unread" });
  if (refused.length > 0 || errors.length > 0) return { refused: refused.sort((a, b) => a.index - b.index), errors, after, checked, rows: [], skipped: [] };

  const whole = draftOf(after, known);
  const node = new Map(whole.nodes.map((n) => [n.key, n]));
  const rebuilt = new Set(whole.rebuilt);
  const written = new Set(whole.ai_written);
  const touched = new Set<string>();
  const madeWith = new Set<string>();
  const sessionIn = (key: string): string => before.sessions.get(key) ?? key;
  /** What these keys hold, as rows, in the draft's own order. */
  const nodesOf = (keys: string[]): NewNode[] => {
    const mine = new Set(keys);
    keys.forEach((key) => touched.add(key));
    return whole.nodes.filter((n) => mine.has(n.key)).map(({ uses: _uses, ...n }) => ({ ...n, ...(rebuilt.has(n.key) && { rebuilt: true as const }), ...(written.has(n.key) && { ai_written: true as const }) }));
  };
  const eventsOf = (keys: string[]): NewEvent[] => whole.events.filter((event) => keys.includes(event.step));
  const where = (after_: string | null | undefined, name: (key: string) => string = (key) => key) => (after_ === undefined ? {} : { after: after_ === null ? null : name(after_) });
  const sessionOf = (step: string): string => list(after.sessions).filter(isObj).find((session) => list(session.steps).some((one) => keyOf(one) === step))?.key as string;

  let at = 0;
  const rows = changes.flatMap((change): DraftChange[] => {
    const patch = old.patches[at++];
    switch (change.op) {
      case "add_part": {
        const part = change.part as Obj;
        return [{ op: "add_part", key: part.key as string, name: String((part.name as Obj).value ?? "") }];
      }
      case "add_session": {
        const session = change.session as Obj;
        const key = session.key as string;
        const held = list(after.sessions).find((one) => keyOf(one) === key) as Obj;
        const { workstream: _part, proposed_links: _links, ...meta } = whole.sessions.find((one) => one.key === key)?.meta ?? {};
        // What later changes put in this session comes with them.
        const setups = list(session.setup).map((item, i) => keyOf(item) ?? `${key}:setup:${i}`);
        const keys = [...keysIn(session).filter((one) => one !== key), ...setups].filter((one, i, all) => all.indexOf(one) === i);
        if (typeof meta.tool === "string") madeWith.add(meta.tool);
        return [{ op: "add_session", key, ...where(change.after, sessionIn), meta, ...(change.into !== undefined && { part: change.into }), nodes: held ? nodesOf(keys) : [], events: eventsOf(keys) }];
      }
      case "add_step": {
        const keys = keysIn(change.step as Json);
        return [{ op: "add_nodes", session: sessionIn(change.into as string), ...where(change.after), nodes: nodesOf(keys), events: eventsOf(keys) }];
      }
      case "add_piece": {
        const nodes = nodesOf([keyOf(change.piece) as string]);
        return nodes.length > 0 ? [{ op: "add_nodes", step: change.into as string, nodes }] : [];
      }
      case "add_link": {
        const link = change.link as Obj;
        if ("kind" in link) {
          // A session with no key of its own on the draft is named by the one the database knows.
          const kept = (key: Json | undefined): Json => (typeof key === "string" ? (whole.sessions.some((one) => one.key === key) && before.sessions.has(key) ? sessionIn(key) : key) : (key ?? null));
          return [{
            op: "propose_link",
            link: {
              ...link,
              parts: list(link.parts).map((part) => (isObj(part) && part.type === "session" ? { ...part, key: kept(part.key) } : part)),
              ...(link.source_session !== undefined && { source_session: kept(link.source_session) }),
              found: "composed",
            },
          }];
        }
        const use = node.get(String(link.to))?.uses.find((one) => one.key === link.from);
        return use ? [{ op: "add_use", key: String(link.to), use }] : [];
      }
      case "set_result": {
        touched.add("result");
        const n = node.get("result");
        return [{ op: "set_result", payload: n?.payload ?? {}, values: n?.values ?? {}, live_url: whole.live_url }];
      }
      case "move_step":
        return [{ op: "move_step", key: change.key as string, session: sessionIn(change.into ?? sessionOf(change.key as string)), ...where(change.after) }];
      case "set_gaps":
        return [{ op: "set_gaps", gaps: whole.gaps }];
      case "set_classification": {
        const { built, method, autonomy, stack, labels_converted } = checked.classification;
        return [{ op: "set_classification", classification: { built, method, autonomy, stack, labels_converted } }];
      }
      case "replace":
        touched.add(change.key);
        return [{ ...patch, ai_written: written.has(change.key) }];
      default:
        return [patch];
    }
  });
  const skipped = whole.skipped.filter((one) => one.key !== null && touched.has(one.key));
  const by_key = Object.fromEntries([...touched].filter((key) => node.has(key)).map((key) => [key, whole.values.by_key?.[key] ?? {}]));
  const counts = counted(state.record?.counts, stood.counts as unknown as Json, checked.counts as unknown as Json);
  rows.push({ op: "record", counts, by_key, skipped, secrets, made_with: [...madeWith] });
  return { refused, errors, after, checked, rows, skipped };
}
