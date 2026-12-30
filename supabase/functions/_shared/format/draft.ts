// =============================================================================
// openbuilds-build: a checked document as the composer's rows (MC-06)
// =============================================================================
// A composed draft is written by public.create_composed_draft
// (20261227120000_mc06_composed_drafts.sql). The database decides who owns it,
// that it is a draft, which node types exist and that every link stays inside
// the draft. This module decides only what the database cannot know: which
// payload key each of the format's values is stored under, so a composed draft
// opens in the composer exactly as one made there would.
//
// The format names a value by the SECTION key of its tile
// (src/lib/build/tileSections.ts); the composer stores it under a PAYLOAD key.
// Most are the same word. FIELD_PAYLOAD lists the ones that are not, read from
// the composer's readers (src/lib/build/graph.ts, src/lib/build/setup.ts,
// src/pages/site/compose/detailsView.ts) and the iht fixture
// (e2e/build-page/build.ts). A field with no entry is stored under its own key.
//
// A step is a top-level node carrying payload.session. A piece it sent is
// nested inside it (parent_id, its order as position); a piece it made sits at
// the top level naming it in payload.made_by, with payload.order (SW-02, SW-04,
// the tile rule). A piece no step made sits at the top level of its session. A
// link is payload.uses on the step or piece that uses it. Nodes are named by
// the document's own keys here; the database gives each a uuid.
//
// Every value's source goes beside it: on the node, { <payload key>: { source } };
// for the build's own values, on the draft's record. Where it came from, its ref,
// is kept on the draft's record too, by key, for the builder only: anyone can
// read a posted build's nodes.
//
// PURE. No I/O. Imported by the edge function and, by relative path, by src/.
// =============================================================================

import { redactSecrets } from "../redact/index.ts";
import type { RedactFinding } from "../redact/index.ts";
import { commandForStorage, commandPayloadOf } from "./command.ts";
import { textForStorage } from "./text.ts";
import { workflowForStorage } from "./workflow.ts";
import { isFromOutput } from "./check.ts";
import type { Json } from "./validate.ts";

type Obj = Record<string, Json>;
const isObj = (value: unknown): value is Obj => typeof value === "object" && value !== null && !Array.isArray(value);
const list = (value: unknown): Json[] => (Array.isArray(value) ? value : []);
const isValue = (value: unknown): value is Obj => isObj(value) && "value" in value && "source" in value;
const str = (value: unknown): string | null => (typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : null);
const keyOf = (value: unknown): string | null => (isObj(value) && typeof value.key === "string" ? value.key : null);

/** Where a value came from, and the record it points at. */
export interface ValueOrigin {
  source: string;
  ref?: Json;
}

/** A value's plain content and where it came from; null when it is not a value. */
function plain(value: Json | undefined): { value: Json; origin: ValueOrigin } | null {
  if (!isValue(value)) return null;
  const origin: ValueOrigin = { source: String(value.source) };
  if (isObj(value.source_ref)) origin.ref = value.source_ref;
  return { value: value.value, origin };
}

/** A Field (one value, or a list of them) as stored: the value, or the list of values. The origin of the first, and every source. */
function field(value: Json | undefined): { value: Json; origin: ValueOrigin; sources: string[] } | null {
  if (Array.isArray(value)) {
    const items = value.map((item) => plain(item)).filter((item): item is NonNullable<ReturnType<typeof plain>> => item !== null);
    if (items.length === 0) return null;
    const sources = [...new Set(items.map((item) => item.origin.source))];
    return { value: items.map((item) => item.value), origin: { source: sources.length === 1 ? sources[0] : "mixed" }, sources };
  }
  const one = plain(value);
  return one ? { ...one, sources: [one.origin.source] } : null;
}

/** Any object of the format with its values turned to their plain content: a command, a text, a workflow, a completeness. */
function unwrap(value: Json): Json {
  if (isValue(value)) return value.value;
  if (Array.isArray(value)) return value.map(unwrap);
  if (isObj(value)) {
    const out: Obj = {};
    for (const [k, v] of Object.entries(value)) out[k] = unwrap(v);
    return out;
  }
  return value;
}

// ---------------------------------------------------------------------------
// The words
// ---------------------------------------------------------------------------

/** A step's kind as the node type the composer stores it under. A code prompt is a prompt whose body is code. */
export const STEP_TYPE: Record<string, string> = {
  prompt: "prompt",
  code_prompt: "prompt",
  manual: "manual_step",
  check: "eval_run",
};

/** A piece's kind as its node type (graph.ts's *_TYPE constants; retrieval.ts; the tile rule's two new types). */
/** The node types the composer draws inside a step only with `payload.step: true` (graph.ts isStepTile). */
export const SENT_TILE_TYPES: ReadonlySet<string> = new Set(["integration", "system_prompt", "dataset", "repo"]);

export const PIECE_TYPE: Record<string, string> = {
  code: "code",
  file: "document",
  tool: "integration",
  agent: "agent_config",
  team: "team",
  decision: "decision",
  system_prompt: "system_prompt",
  dataset: "dataset",
  retrieval: "retrieval_config",
  repo: "repo",
  command: "command",
  text: "text",
};

/** A setup item's kind as the composer's setup kind and node type (setup.ts). `agent` and `repository` have none. */
export const SETUP_KIND: Record<string, { kind: string; type: string } | null> = {
  instruction: { kind: "instructions", type: "document" },
  skill: { kind: "skill", type: "document" },
  mcp: { kind: "server", type: "integration" },
  hook: { kind: "rule", type: "code" },
  agent: null,
  repository: null,
};

/** Section keys the composer stores under another payload key, by kind (step kinds and piece kinds). */
export const FIELD_PAYLOAD: Record<string, Record<string, string>> = {
  prompt: { response: "reply" },
  code_prompt: { response: "reply" },
  manual: { where: "tool" },
  check: { lastRun: "run_at" },
  code: { code: "source" },
  file: { file: "summary" },
  tool: { tool: "service" },
  agent: { instructions: "system_prompt" },
  team: { instructions: "system_prompt" },
  system_prompt: {},
  dataset: { structure: "columns" },
  decision: {},
  retrieval: {},
  repo: {},
};

/** Where a step's own text goes. */
export const STEP_TEXT: Record<string, string> = { prompt: "text", code_prompt: "text", manual: "text", check: "tested" };

/** Where a piece's name goes, besides the node's title. */
const NAME_PAYLOAD: Record<string, string> = { file: "title", tool: "service" };

// ---------------------------------------------------------------------------
// The rows
// ---------------------------------------------------------------------------

export interface DraftNode {
  /** The document's key: how the database names the node until it has a uuid, and how update_draft finds it. */
  key: string;
  type: string;
  title: string | null;
  /** The step it was sent with (nested), or null. */
  parent: string | null;
  /** The step that made it (top level), or null. */
  made_by: string | null;
  /** The session it belongs to, by the document's key; null for the Result. */
  session: string | null;
  /** Its place: the order inside its step for a nested piece; the build's order for the rest. */
  position: number;
  /** What it holds, under the composer's keys. session, made_by, uses and setup.session are written by the database. */
  payload: Obj;
  /** The setup kind, for a setup item. */
  setup: string | null;
  /** What it uses, by key: { kind, key }. */
  uses: { kind: string; key: string }[];
  /** Commands a Check was tried with, by key. */
  tried_with: string[];
  /** Where each stored value came from, by payload key. */
  values: Record<string, ValueOrigin>;
}

export interface DraftSession {
  key: string;
  /** making.sessions_meta for it: tool, model, date, title, workstream, effort, cost, currency, tokens. */
  meta: Obj;
}

export interface DraftEvent {
  step: string;
  kind: string;
  text: string;
}

export interface Skipped {
  key: string | null;
  kind: string;
  /** "no_node_type": the site has no such kind yet. "no_setup_kind": the composer keeps no setup of this kind. */
  why: "no_node_type" | "no_setup_kind";
}

/** RE-01: what the builder alone may see about a step or piece: it is stored on composed_drafts, which only its owner reads. */
export interface DraftNotes {
  /** The breakdown's details it holds. */
  details?: string[];
  /** What it was written from. */
  worked_from?: Obj[];
  /** Where its values came from, by payload key. Never in a node: a posted build's nodes can be read by anyone. */
  refs?: Record<string, Obj>;
  /** RE-06: what the composer's own keys don't say, so the draft can be read back: a code prompt, a setup item's state, the Result's files. */
  kind?: string;
  state?: string;
  files?: string[];
}

/** What `composed_drafts."values"` holds: the build's own values, how it was composed, and notes by step or piece key. */
export interface DraftValues {
  title?: ValueOrigin;
  description?: ValueOrigin;
  made_for?: ValueOrigin;
  result?: ValueOrigin;
  approach?: string;
  by_key?: Record<string, DraftNotes>;
}

export interface DraftRows {
  title: string;
  outcome: string | null;
  made_for: string[];
  made_with: string[];
  live_url: string | null;
  workstreams: { key: string; name: string }[];
  sessions: DraftSession[];
  nodes: DraftNode[];
  events: DraftEvent[];
  values: DraftValues;
  /** Steps whose prompt was rebuilt, by key, in order. */
  rebuilt: string[];
  /** Nodes whose main value was written by the AI, by key. */
  ai_written: string[];
  gaps: { where: string | null; text: string }[];
  skipped: Skipped[];
}

/** The node types a draft can hold today. The database refuses any other; the caller passes the registry's. */
export type TypeKnown = (type: string) => boolean;

/** Half of what composed_drafts holds for one draft (composed_drafts_record_size, 400,000 bytes). */
const MAX_REFS_BYTES = 200_000;

/** A checked document as the rows a composed draft is written from. Never throws on a checked document. */
export function draftOf(doc: unknown, known: TypeKnown = () => true): DraftRows {
  const d = isObj(doc) ? doc : {};
  const rows: DraftRows = {
    title: (str(plain(d.title)?.value) ?? "").trim() || "Untitled build",
    outcome: str(plain(d.description)?.value),
    made_for: list(d.made_for).map((v) => str(plain(v)?.value)).filter((v): v is string => Boolean(v)),
    made_with: [],
    live_url: null,
    workstreams: [],
    sessions: [],
    nodes: [],
    events: [],
    values: {},
    rebuilt: [],
    ai_written: [],
    gaps: [],
    skipped: [],
  };
  const header = (name: "title" | "description" | "made_for", value: Json | undefined) => {
    const f = field(value);
    if (f) rows.values[name] = f.origin;
  };
  header("title", d.title);
  header("description", d.description);
  header("made_for", d.made_for);

  // RE-01. A posted build's nodes can be read by anyone, so nothing about the breakdown, and no path, goes in one.
  const fromOutput = isFromOutput(d);
  if (typeof d.approach === "string") rows.values.approach = d.approach;
  const notes = (key: string, add: DraftNotes) => {
    if (Object.keys(add).length === 0) return;
    rows.values.by_key ??= {};
    rows.values.by_key[key] = { ...rows.values.by_key[key], ...add };
  };
  const notesOf = (item: Obj): DraftNotes => {
    const details = list(item.details).filter((id): id is string => typeof id === "string");
    const worked_from = list(item.worked_from).filter(isObj);
    return { ...(details.length > 0 && { details }), ...(worked_from.length > 0 && { worked_from }) };
  };

  // Parts: the session names its part (making.sessions_meta[key].workstream).
  const partOf = new Map<string, string>();
  for (const part of list(d.parts)) {
    if (!isObj(part) || typeof part.key !== "string") continue;
    rows.workstreams.push({ key: part.key, name: str(plain(part.name)?.value) ?? "" });
    for (const s of list(part.sessions)) if (typeof s === "string" && !partOf.has(s)) partOf.set(s, part.key);
  }

  let position = 0;
  const harnesses = new Set<string>();
  const kindOfKey = new Map<string, string>();

  const node = (n: Omit<DraftNode, "uses" | "tried_with" | "values" | "setup"> & Partial<Pick<DraftNode, "values" | "setup" | "tried_with">>): DraftNode => {
    const full: DraftNode = { uses: [], tried_with: [], values: {}, setup: null, ...n };
    const refs = Object.entries(full.values).filter(([, origin]) => origin.ref !== undefined).map(([at, origin]) => [at, origin.ref as Obj]);
    if (refs.length > 0) notes(full.key, { refs: Object.fromEntries(refs) });
    full.values = Object.fromEntries(Object.entries(full.values).map(([at, { source }]) => [at, { source }]));
    rows.nodes.push(full);
    return full;
  };

  /** Each field of `fields` under its payload key, with its origin. */
  const putFields = (kind: string, fields: Json | undefined, payload: Obj, values: Record<string, ValueOrigin>) => {
    if (!isObj(fields)) return;
    const map = FIELD_PAYLOAD[kind] ?? {};
    for (const [section, value] of Object.entries(fields)) {
      const f = field(value);
      if (!f) continue;
      const at = map[section] ?? section;
      payload[at] = fromOutput && section === "variables" ? variablesOf(f.value) : f.value;
      values[at] = f.origin;
    }
  };

  const pieceRow = (piece: Obj, session: string, step: string | null): void => {
    const kind = String(piece.kind);
    const key = keyOf(piece);
    const type = PIECE_TYPE[kind];
    if (!key || !type) return;
    if (!known(type)) {
      rows.skipped.push({ key, kind, why: "no_node_type" });
      return;
    }
    kindOfKey.set(key, kind);
    const payload: Obj = {};
    const values: Record<string, ValueOrigin> = {};
    const name = plain(piece.name);
    if (name) {
      values.title = name.origin;
      if (NAME_PAYLOAD[kind]) {
        payload[NAME_PAYLOAD[kind]] = name.value;
        values[NAME_PAYLOAD[kind]] = name.origin;
      }
    }
    putFields(kind, piece.fields, payload, values);
    if (kind === "command" && isObj(piece.command)) {
      const c = piece.command;
      Object.assign(payload, commandPayloadOf(unwrap(c) as Obj));
      const origin = plain(c.text)?.origin;
      if (origin) values.command = origin;
    }
    if (kind === "text" && isObj(piece.text)) {
      const t = piece.text;
      payload.variant = t.variant ?? null;
      if (t.heading !== undefined) payload.heading = unwrap(t.heading);
      payload.text = unwrap(t.body ?? "");
      if (isObj(t.plan)) payload.plan = unwrap(t.plan);
      const origin = plain(t.body)?.origin;
      if (origin) values.text = origin;
    }
    if (isObj(piece.workflow)) payload.workflow = unwrap(piece.workflow);
    if (isObj(piece.completeness)) payload.completeness = unwrap(piece.completeness);
    const sent = step !== null && piece.role === "sent";
    // CA-12 P7, CA-15 P9: a tool, system prompt, dataset or repository is a tile in its step only when it says so.
    if (sent && SENT_TILE_TYPES.has(type)) payload.step = true;
    const order = typeof piece.order === "number" ? piece.order : null;
    // TR-05: a command's folder is a label and its secrets are counted, whichever way it came.
    if (kind === "command") Object.assign(payload, commandForStorage(payload));
    // TR-06: so are a text's.
    if (kind === "text") Object.assign(payload, textForStorage(payload));
    // TR-07: and a workflow file's.
    if (payload.workflow) Object.assign(payload, workflowForStorage(payload));
    if (step !== null) payload.order = order;
    // TR-09: no source records the step that made it, so it stands on its session until the builder moves it. Nothing is made up for it.
    else if (type === "code" || type === "document") payload.unplaced = true;
    const title = str(name?.value) ?? (kind === "code" ? str(payload.filename) : null);
    node({
      key,
      type,
      title,
      parent: sent ? step : null,
      made_by: step !== null && !sent ? step : null,
      session,
      position: sent ? (order ?? 0) : position++,
      payload,
      values,
    });
    notes(key, notesOf(piece));
    if (mainOf(kind, values)?.source === "ai_written") rows.ai_written.push(key);
  };

  for (const session of list(d.sessions)) {
    if (!isObj(session) || typeof session.key !== "string") continue;
    const sk = session.key;
    const meta: Obj = {};
    const metaValue = (name: string, value: Json | undefined) => {
      const p = plain(value);
      if (p && p.value !== null && p.value !== "") meta[name] = p.value;
    };
    metaValue("tool", session.harness);
    metaValue("model", session.model);
    metaValue("date", session.date);
    metaValue("title", session.title);
    metaValue("effort", session.effort);
    metaValue("cost", session.cost);
    metaValue("tokens", session.tokens);
    if (typeof session.currency === "string") meta.currency = session.currency;
    if (partOf.has(sk)) meta.workstream = partOf.get(sk) as string;
    // RE-06: the document's key, so a step can be added to this session later. LP-07 reads it too.
    meta.composed_key = sk;
    const harness = str(meta.tool);
    if (harness) harnesses.add(harness);
    rows.sessions.push({ key: sk, meta });

    // Setup: what was in place before the session began.
    for (const item of list(session.setup)) {
      if (!isObj(item)) continue;
      const kind = String(item.kind);
      const into = SETUP_KIND[kind];
      if (!into) {
        rows.skipped.push({ key: keyOf(item), kind: `setup_${kind}`, why: "no_setup_kind" });
        continue;
      }
      const key = keyOf(item) ?? `${sk}:setup:${rows.nodes.length}`;
      const payload: Obj = {};
      const values: Record<string, ValueOrigin> = {};
      const name = plain(item.name);
      const content = plain(item.content);
      if (name) values.title = name.origin;
      if (into.kind === "instructions" || into.kind === "skill") {
        if (name) payload.title = name.value;
        if (content) {
          payload.text = content.value;
          values.text = content.origin;
        }
        if (into.kind === "skill" && name) payload.skill = { name: name.value };
      } else if (into.kind === "server") {
        if (name) payload.service = name.value;
      } else {
        if (content) {
          payload.source = content.value;
          values.source = content.origin;
        }
        payload.rule = { when: name?.value ?? "" };
      }
      if (item.state === "loaded") payload.loaded = "start";
      else if (typeof item.state === "string") notes(key, { state: item.state });
      node({ key, type: into.type, title: str(name?.value), parent: null, made_by: null, session: sk, position: position++, payload, values, setup: into.kind });
    }

    for (const step of list(session.steps)) {
      if (!isObj(step) || typeof step.key !== "string") continue;
      const kind = String(step.kind);
      const type = STEP_TYPE[kind];
      if (!type) continue;
      kindOfKey.set(step.key, kind);
      const payload: Obj = {};
      const values: Record<string, ValueOrigin> = {};
      const text = plain(step.text);
      if (text) {
        payload[STEP_TEXT[kind]] = text.value;
        values[STEP_TEXT[kind]] = text.origin;
        if (text.origin.source === "rebuilt") rows.rebuilt.push(step.key);
        if (text.origin.source === "ai_written") rows.ai_written.push(step.key);
      }
      const model = plain(step.model);
      if (model) {
        payload.model = model.value;
        values.model = model.origin;
      }
      putFields(kind, step.fields, payload, values);
      if (kind === "manual" && isObj(step.command)) {
        // TR-05: a command run by hand keeps its keys on the step itself, as a command inside a step does.
        Object.assign(payload, commandForStorage(commandPayloadOf(unwrap(step.command) as Obj)));
        const origin = plain(step.command.text)?.origin;
        if (origin) values.command = origin;
      }
      const tried = list(step.tried_with).filter((k): k is string => typeof k === "string");
      // TR-08: the tool proposes these links; the builder keeps them in the Check's window, and until then only they see them.
      if (tried.length > 0) payload.tried_with_proposed = true;
      node({ key: step.key, type, title: null, parent: null, made_by: null, session: sk, position: position++, payload, values, tried_with: tried });
      notes(step.key, { ...notesOf(step), ...(kind === "code_prompt" && { kind }) });
      for (const piece of list(step.pieces)) if (isObj(piece)) pieceRow(piece, sk, step.key);
      for (const event of list(step.events)) {
        if (!isObj(event)) continue;
        const t = str(plain(event.text)?.value);
        if (t && ["milestone", "breakage", "deploy", "note"].includes(String(event.kind))) rows.events.push({ step: step.key, kind: String(event.kind), text: t });
      }
    }
    for (const piece of list(session.pieces)) if (isObj(piece)) pieceRow(piece, sk, null);
  }
  rows.made_with = [...harnesses];

  // The Result.
  if (isObj(d.result)) {
    const r = d.result;
    const payload: Obj = {};
    const values: Record<string, ValueOrigin> = {};
    const summary = plain(r.summary);
    if (summary) {
      payload.summary = summary.value;
      values.summary = summary.origin;
      rows.values.result = summary.origin;
    }
    const url = plain(r.url);
    if (url) {
      payload.url = url.value;
      values.url = url.origin;
      rows.live_url = str(url.value);
    }
    if (typeof r.kind === "string") payload.kind = r.kind;
    const files = list(r.files).filter((key): key is string => typeof key === "string");
    if (files.length > 0) notes("result", { files });
    node({ key: "result", type: "result", title: null, parent: null, made_by: null, session: null, position: position++, payload, values });
  }

  // LP-07: how the sessions and steps fit together is proposed, never written as said. It waits on the first session's entry, by the
  // document's keys, which each session keeps, until the builder groups it or says not now (`src/lib/build/linkProposals.ts`).
  const proposed = list(d.links).filter((link): link is Obj => isObj(link) && "kind" in link).map((link): Obj => ({ ...link, found: "composed" }));
  if (proposed.length > 0 && rows.sessions.length > 0) {
    rows.sessions[0].meta.proposed_links = proposed;
  }

  // Links: the thing that uses a piece names it.
  const held = new Set(rows.nodes.map((n) => n.key));
  for (const link of list(d.links)) {
    if (!isObj(link) || typeof link.from !== "string" || typeof link.to !== "string") continue;
    if (!held.has(link.from) || !held.has(link.to)) continue;
    const to = rows.nodes.find((n) => n.key === link.to) as DraftNode;
    // CN-07: a file (or code) a step made is used as a file, so the step that reads it has its tag and the maker its "Used in".
    const from = rows.nodes.find((n) => n.key === link.from) as DraftNode;
    const madeFile = from.made_by !== null && (from.type === "document" || from.type === "code");
    to.uses.push({ kind: kindOfKey.get(link.from) === "tool" ? "tool" : madeFile ? "file" : "output", key: link.from });
  }
  for (const n of rows.nodes) n.tried_with = n.tried_with.filter((k) => held.has(k));

  // The draft's record has a limit of its own. A draft that would have fitted without its refs is stored without them.
  const by_key = rows.values.by_key ?? {};
  if (new TextEncoder().encode(JSON.stringify(Object.values(by_key).map((n) => n.refs))).length > MAX_REFS_BYTES) {
    for (const [key, { refs: _refs, ...rest }] of Object.entries(by_key)) {
      if (Object.keys(rest).length > 0) by_key[key] = rest;
      else delete by_key[key];
    }
  }

  for (const gap of list(d.gaps)) {
    if (!isObj(gap)) continue;
    const text = str(plain(gap.text)?.value);
    if (text) rows.gaps.push({ where: typeof gap.where === "string" ? gap.where : null, text });
  }
  return rows;
}

/** "client: the name on the cover", as the composer keeps a variable: its name, and what to put there. */
function variablesOf(value: Json): Json {
  return (Array.isArray(value) ? value : [value]).map((line) => {
    const [, name, description] = /^\s*\{?\s*([^:{}]+?)\s*\}?\s*:\s*(\S[\s\S]*)$/.exec(String(line)) ?? [];
    return name === undefined ? line : { name, description: description.trim() };
  });
}

/** The value a tile shows first, for the "Written by" tag. */
function mainOf(kind: string, values: Record<string, ValueOrigin>): ValueOrigin | undefined {
  const main: Record<string, string> = { code: "source", file: "summary", agent: "system_prompt", team: "system_prompt", system_prompt: "text", dataset: "description", repo: "description", command: "command", text: "text" };
  return values[main[kind] ?? ""] ?? values.title;
}

// ---------------------------------------------------------------------------
// Secrets, removed from every value
// ---------------------------------------------------------------------------

/** Every string in the document, and every property name, with secrets removed; findings by kind and count only. */
export function redactDocument(doc: unknown): { doc: Json; findings: RedactFinding[] } {
  const counts = new Map<string, number>();
  const clean = (text: string): string => {
    const { text: out, findings } = redactSecrets(text);
    for (const f of findings) counts.set(f.kind, (counts.get(f.kind) ?? 0) + f.count);
    return out;
  };
  const walk = (value: unknown): Json => {
    if (typeof value === "string") return clean(value);
    if (Array.isArray(value)) return value.map(walk);
    if (isObj(value)) {
      const out: Obj = {};
      for (const [k, v] of Object.entries(value)) out[clean(k)] = walk(v);
      return out;
    }
    return (value ?? null) as Json;
  };
  const out = walk(doc);
  return { doc: out, findings: [...counts].map(([kind, count]) => ({ kind, count })) };
}

// ---------------------------------------------------------------------------
// Changes to a composed draft
// ---------------------------------------------------------------------------

/** One change, as update_draft takes it: a step or piece replaced by key, one removed, or the title or description. */
export type DraftPatchIn =
  | { op: "replace"; key: string; step?: Json; piece?: Json }
  | { op: "remove"; key: string }
  | { op: "set_title"; value: Json }
  | { op: "set_description"; value: Json };

/** A change as the database applies it: the node's new content, under the composer's keys. */
export type DraftPatch =
  | { op: "replace"; key: string; type: string; title: string | null; payload: Obj; values: Record<string, ValueOrigin> }
  | { op: "remove"; key: string }
  | { op: "set_title"; value: string; origin: ValueOrigin }
  | { op: "set_description"; value: string | null; origin: ValueOrigin };

/**
 * The changes as rows. A replacement carries content only: where the node sits (session, parent, maker, order, uses)
 * stays as stored. A change this cannot read is returned in `refused` by index, and nothing is applied.
 * Its values say how each is known and never where from: a node can be read by anyone once the build is posted.
 */
export function patchesOf(patches: DraftPatchIn[], known: TypeKnown = () => true): { patches: DraftPatch[]; refused: number[] } {
  const out: DraftPatch[] = [];
  const refused: number[] = [];
  patches.forEach((p, i) => {
    if (p.op === "remove") return void out.push({ op: "remove", key: p.key });
    if (p.op === "set_title" || p.op === "set_description") {
      const v = plain(p.value as Json);
      if (!v || (p.op === "set_title" && !(str(v.value) ?? "").trim())) return void refused.push(i);
      return void out.push(p.op === "set_title" ? { op: "set_title", value: (str(v.value) as string).trim(), origin: v.origin } : { op: "set_description", value: str(v.value), origin: v.origin });
    }
    // Write the one step or piece as a one-session document and take its node back.
    const step = isObj(p.step) ? { ...p.step, key: p.key, pieces: [] } : null;
    const piece = isObj(p.piece) ? { ...p.piece, key: p.key, role: "came_back", order: null } : null;
    if (!step === !piece) return void refused.push(i);
    const doc = { title: { value: "x", source: "ai_written" }, sessions: [{ key: "s", harness: { value: "x", source: "ai_written" }, steps: step ? [step] : [{ key: "__holder", kind: "manual", pieces: [piece] }] }] };
    const rows = draftOf(doc, known);
    const n = rows.nodes.find((candidate) => candidate.key === p.key);
    if (!n) return void refused.push(i);
    const payload = { ...n.payload };
    delete payload.order;
    out.push({ op: "replace", key: p.key, type: n.type, title: n.title, payload, values: n.values });
  });
  return { patches: out, refused };
}
