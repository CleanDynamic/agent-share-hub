/* CS-13b: a saved copy of a piece, read back as a build's own tree, so it is drawn by the same List as the build page.

   Three places keep a copy: Library (`StepSnapshot`, `PartSnapshot`, `SessionSnapshot`, src/lib/library/savedItems.ts), a comment
   (`PieceSnapshot`, src/lib/social/work.ts) and a post attachment (a snapshot taken while the build was a draft). They differ in shape;
   `copyOf` reads any of them into one `SavedCopy`, and `treeOf` makes the nodes the reader's pipeline takes. Pure. */

import type { Json } from "@/integrations/supabase/types";
import type { NodeTree } from "@/lib/build/types";
import type { PieceKey } from "@/lib/social";

export interface CopyNode {
  id: string;
  type: string;
  title: string | null;
  note: string | null;
  payload: Record<string, unknown>;
  children: CopyNode[];
  /** TR-03: a piece a step brought back, copied on its own. */
  made?: true;
  /** RP-05: the number a step of a session has in its build ("3"), when its copy keeps one. */
  number?: string;
}

export interface CopySession {
  key: string;
  title: string | null;
  model: string | null;
  tool: string | null;
  date: string | null;
  nodes: CopyNode[];
}

export interface SavedCopy {
  kind: PieceKey["kind"];
  /** The part's name, a session's title, or a step's title. */
  title: string | null;
  /** A step: its own node, with its children. */
  step?: CopyNode;
  /** A session (one) or a part (every session in it). */
  sessions: CopySession[];
  /** A copy made before nodes were kept: only prompt text (or step titles) is held. */
  old: boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const str = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);

/** A node as a copy stores it (`PartChild`), or as a comment's snapshot lists a step (`{ number, title }`). */
function nodeOf(value: unknown, at: string): CopyNode | null {
  if (!isRecord(value)) return null;
  const payload = isRecord(value.payload) ? { ...value.payload } : {};
  if (typeof value.text === "string" && payload.text === undefined) payload.text = value.text;
  const children = (Array.isArray(value.children) ? value.children : []).map((child, index) => nodeOf(child, `${at}.${index}`)).filter((child): child is CopyNode => child !== null);
  const type = str(value.type) ?? "prompt";
  // TR-03: a copy names a made file by its kind; the build stores it as a document.
  return { id: str(value.id) ?? at, type: type === "file" && (value.made === true || str(payload.made_by)) ? "document" : type, title: str(value.title), note: str(value.note), payload, children, ...(value.made === true ? { made: true as const } : null), ...(str(value.number) ? { number: value.number as string } : null) };
}

const nodesOf = (list: unknown, at: string): CopyNode[] => (Array.isArray(list) ? list : []).map((entry, index) => nodeOf(entry, `${at}-${index}`)).filter((node): node is CopyNode => node !== null);

function sessionOf(value: unknown, key: string): CopySession | null {
  if (!isRecord(value)) return null;
  const source = isRecord(value.source) ? value.source : {};
  const facts = isRecord(value.facts) ? value.facts : {};
  const own = isRecord(value.payload) ? value.payload : {};
  // A copy that keeps its nodes is read as they are; an older one holds the prompts' text, one tile each.
  const nodes = Array.isArray(value.nodes) ? nodesOf(value.nodes, key) : nodesOf(Array.isArray(value.prompts) ? value.prompts.map((prompt) => (isRecord(prompt) ? { type: "prompt", title: prompt.title, number: prompt.number, payload: { text: prompt.text, ...(prompt.sent_by ? { sent_by: prompt.sent_by } : null) } } : prompt)) : [], key);
  return {
    key,
    title: str(value.title),
    model: str(value.model) ?? str(own.model) ?? str(facts.model),
    tool: str(source.tool) ?? str(own.tool),
    date: str(source.date),
    nodes,
  };
}

/** Whether a session copy was made before nodes were kept: it holds `prompts` and no `nodes`. */
export const isOldSession = (value: unknown): boolean => isRecord(value) && !Array.isArray(value.nodes) && Array.isArray(value.prompts);

/** The copy as the code reads it, or null when what was stored is not a copy of that piece. */
export function copyOf(stored: unknown, piece: PieceKey): SavedCopy | null {
  if (!isRecord(stored)) return null;
  if (piece.kind === "session") {
    const session = sessionOf(Array.isArray(stored.steps) && !stored.prompts && !stored.nodes ? { ...stored, nodes: nodesOf(stored.steps, piece.key) } : stored, piece.key);
    if (!session) return null;
    // A comment's session copy lists its steps as `{ number, title }`: each is a tile with its title.
    return { kind: "session", title: session.title, sessions: [session], old: isOldSession(stored) || (Array.isArray(stored.steps) && !stored.nodes) };
  }
  if (piece.kind === "part") {
    // A part saved from a build: its sessions, each as a session is kept.
    if (Array.isArray(stored.sessions)) {
      const sessions = stored.sessions.map((entry, index) => sessionOf(entry, `${piece.key}-${index}`)).filter((entry): entry is CopySession => entry !== null);
      return { kind: "part", title: str(stored.title), sessions, old: stored.sessions.some(isOldSession) };
    }
    // A tile kept with its children (`PartSnapshot`): one session of the tile's steps, under the part's name.
    const children = nodesOf(stored.children, piece.key);
    const own = Array.isArray(stored.children) ? children : [];
    return { kind: "part", title: str(stored.title), sessions: [{ key: `${piece.key}-0`, title: null, model: null, tool: null, date: null, nodes: own }], old: !Array.isArray(stored.children) && !Array.isArray(stored.steps) };
  }
  const payload = isRecord(stored.payload) ? stored.payload : {};
  // RP-05: a piece a step brought back, copied from a draft on its own, says so by the step it names. Without its step it is one still.
  const step = nodeOf({ ...stored, id: piece.id || "copied", payload, children: stored.children, ...(str(payload.made_by) ? { made: true } : null) }, piece.id || "copied");
  return step ? { kind: "step", title: step.title, step, sessions: [], old: false } : null;
}

let counter = 0;

const treeNode = (node: CopyNode, at: number, parent: string | null, session: string | null): NodeTree => {
  const id = node.id || `copy-${++counter}`;
  return {
    id,
    build_id: "copy",
    parent_id: parent,
    position: at + 1,
    type: node.type,
    title: node.title,
    note: node.note,
    payload: { ...node.payload, ...(session ? { session } : null) } as unknown as Json & NodeTree["payload"],
    source_ref: session ? ({ source: "copy", import_session_id: session } as unknown as Json) : null,
    event_id: null,
    is_gap: false,
    created_at: "1970-01-01T00:00:00.000Z",
    updated_at: "1970-01-01T00:00:00.000Z",
    children: node.children.map((child, index) => treeNode(child, index, id, null)),
  } as NodeTree;
};

/** The nodes and `making` a copy reads as, in the form `readerViewOf` takes. */
export function treeOf(copy: SavedCopy): { tree: NodeTree[]; making: Record<string, unknown> } {
  if (copy.step) {
    const node = treeNode(copy.step, 0, null, null);
    if (!copy.step.made) return { tree: [node], making: {} };
    // TR-03: a piece a step brought back is drawn as one. It is given a step to sit in, which is not drawn; the copy's own number is put on it.
    const maker = treeNode({ id: `${node.id}-maker`, type: "prompt", title: null, note: null, payload: { text: "" }, children: [] }, 0, null, null);
    return { tree: [maker, { ...node, position: 2, payload: { ...(node.payload as Record<string, unknown>), made_by: maker.id } as unknown as NodeTree["payload"] }], making: {} };
  }
  const meta: Record<string, unknown> = {};
  const tree: NodeTree[] = [];
  copy.sessions.forEach((session, index) => {
    const key = session.key || `saved-${index}`;
    // `sessions_meta` is read where a date is: a copy holds none for a part's tile, so one is given.
    meta[key] = { tool: session.tool, date: session.date ?? "1970-01-01", ...(session.model ? { model: session.model } : null), ...(session.title ? { title: session.title } : null) };
    session.nodes.forEach((node) => tree.push(treeNode(node, 0, null, key)));
  });
  tree.forEach((node, index) => {
    node.position = index + 1;
  });
  return { tree, making: { sessions_meta: meta } };
}
