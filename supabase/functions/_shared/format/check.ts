// =============================================================================
// openbuilds-build: checkBuild (MC-04)
// =============================================================================
// The model writes; the server checks (research 05, sections 5 and 6). This is
// the check. It takes a composed document and returns facts about it: what is
// wrong (errors), what the sources do not record (gaps), how many values came
// from where (counts), what kinds of secret it holds (secrets) and how big it
// is (size). It never rewrites the document and never stores anything.
//
// NOTHING FROM THE DOCUMENT COMES BACK. Every message is a fixed sentence and
// a path; a path is made of the schema's own property names and array indexes.
// No value, no key the document chose, no excerpt, no length of a secret. A
// secret is reported by kind and count, as _shared/redact reports it, after
// being looked for on decoded values one by one, never over serialized JSON.
//
// PURE. No I/O, no Deno or browser API. Importable by the edge function and,
// by relative path, by src/ (as src/lib/secrets/scan.ts imports _shared/).
// =============================================================================

import { redactSecrets } from "../redact/index.ts";
import { FORMAT_FILES, FORMAT_SCHEMA } from "./files.ts";
import { FORMAT_NAME, FORMAT_VERSIONS_READ, MAX_COMPOSED_CHARS, MAX_FILES_PER_DRAFT } from "./limits.ts";
import { type Json, type Schema, validateJson } from "./validate.ts";

/** Where a value came from. */
export const VALUE_SOURCES = ["quoted", "read_from_file", "from_conversation", "ai_written", "rebuilt"] as const;
export type ValueSource = (typeof VALUE_SOURCES)[number];

/** A step is an instruction or something the builder did (the tile rule, questions 1 and 2). */
export const STEP_KINDS = ["prompt", "code_prompt", "manual", "check"] as const;

/** What a step can hold: the tile kinds of tileSections.ts that are not steps, the Result or a session, plus command and text. */
export const PIECE_KINDS = ["code", "file", "tool", "agent", "team", "decision", "system_prompt", "dataset", "retrieval", "repo", "command", "text"] as const;

/** LP-07: the links whose members work side by side, so their work can come together. */
const GROUP_KINDS = new Set(["parallel", "each", "combines"]);

/** Words a model reaches for when it makes an output a step. Each is an output, never a step. */
const OUTPUT_WORDS = new Set<string>([...PIECE_KINDS.filter((k) => k !== "command"), "plan", "workflow", "output", "result", "document", "image"]);

/** The facets a document's classification carries. `autonomy` is one value; the rest are lists. */
export const CLASSIFICATION_FACETS = ["built", "method", "autonomy", "stack"] as const;
export type ClassificationFacet = (typeof CLASSIFICATION_FACETS)[number];

/** classification.json: the taxonomy's selectable ids and labels, written from src/lib/classify/taxonomy.ts. */
const CLASSIFICATION_IDS = JSON.parse(FORMAT_FILES["classification.json"]) as Record<ClassificationFacet, { id: string; label: string }[]>;

/** Per facet: every id, and every label (lower case, trimmed) to the ids that carry it. */
const CLASSIFICATION_INDEX = Object.fromEntries(
  CLASSIFICATION_FACETS.map((facet) => {
    const labels = new Map<string, string[]>();
    for (const { id, label } of CLASSIFICATION_IDS[facet]) {
      const key = label.trim().toLowerCase();
      labels.set(key, [...(labels.get(key) ?? []), id]);
    }
    return [facet, { ids: new Set(CLASSIFICATION_IDS[facet].map((v) => v.id)), labels }];
  }),
) as Record<ClassificationFacet, { ids: Set<string>; labels: Map<string, string[]> }>;

/** An id or a label, as a facet's id: the id itself, the one id a whole label names, or why there is none. */
export function resolveClassification(
  facet: ClassificationFacet,
  written: string,
): { id: string; fromLabel: boolean } | { unmatched: true } | { ambiguous: string[] } {
  const index = CLASSIFICATION_INDEX[facet];
  if (index.ids.has(written)) return { id: written, fromLabel: false };
  const ids = index.labels.get(written.trim().toLowerCase()) ?? [];
  if (ids.length === 1) return { id: ids[0], fromLabel: true };
  return ids.length === 0 ? { unmatched: true } : { ambiguous: ids };
}

/** A document's classification as ids: what gets stored. Labels are turned into their ids; what matches none is left out. */
export interface ResolvedClassification {
  built: string[];
  method: string[];
  autonomy: string | null;
  stack: string[];
  /** How many values were written as labels and turned into ids. */
  labels_converted: number;
}

export interface Finding {
  code: string;
  /** "/sessions/0/steps/2". "" is the document. */
  path: string;
  message: string;
}

export interface CheckCounts {
  values: number;
  by_source: Record<ValueSource, number>;
  sessions: number;
  steps: number;
  pieces: number;
  commands: number;
  declared_gaps: number;
}

export interface CheckResult {
  errors: Finding[];
  gaps: Finding[];
  counts: CheckCounts;
  secrets: { kind: string; count: number }[];
  size: { chars: number; max_chars: number; files: number; max_files: number };
  classification: ResolvedClassification;
}

type Obj = Record<string, Json>;
const isObj = (value: unknown): value is Obj => typeof value === "object" && value !== null && !Array.isArray(value);
const list = (value: unknown): Json[] => (Array.isArray(value) ? value : []);
const keyOf = (value: unknown): string | null => (isObj(value) && typeof value.key === "string" ? value.key : null);
const isValue = (value: unknown): value is Obj => isObj(value) && "value" in value && "source" in value;
const filled = (value: unknown): boolean => isValue(value) && String(value.value ?? "").trim() !== "";

/** Every property name the schema defines. A path carries only these; any other name is "(property n)". */
const SCHEMA_NAMES: ReadonlySet<string> = (() => {
  const names = new Set<string>();
  const visit = (s: unknown): void => {
    if (Array.isArray(s)) return s.forEach(visit);
    if (!isObj(s)) return;
    for (const [k, sub] of Object.entries(s)) {
      if (k === "properties" && isObj(sub)) for (const name of Object.keys(sub)) names.add(name);
      visit(sub);
    }
  };
  visit(FORMAT_SCHEMA);
  return names;
})();

/** One step of a path, for a property of an object. */
const segment = (name: string, extra: () => number): string => (SCHEMA_NAMES.has(name) ? name : `(property ${extra()})`);

/** A piece's content, values only, for telling a copy from a link. */
function signature(piece: Obj): string {
  const strip = (value: Json): Json => {
    if (isValue(value)) return value.value;
    if (Array.isArray(value)) return value.map(strip);
    if (isObj(value)) {
      const out: Obj = {};
      for (const k of Object.keys(value).sort()) out[k] = strip(value[k]);
      return out;
    }
    return value;
  };
  const { key: _k, role: _r, order: _o, producing_step: _p, completeness: _c, ...content } = piece;
  return JSON.stringify(strip(content as Json));
}

/** Reads a document's text as JSON. The error names the problem and never the text. */
export function readDocument(input: unknown): { doc: unknown; chars: number; error: Finding | null } {
  if (typeof input !== "string") {
    let chars = 0;
    try {
      chars = JSON.stringify(input)?.length ?? 0;
    } catch {
      chars = 0;
    }
    return { doc: input, chars, error: null };
  }
  try {
    return { doc: JSON.parse(input), chars: input.length, error: null };
  } catch {
    return { doc: null, chars: input.length, error: { code: "not_json", path: "", message: "The document is not JSON. Send the object itself, or its JSON text." } };
  }
}

/** Checks a composed document. Never throws, never rewrites, never stores. */
export function checkBuild(input: unknown): CheckResult {
  const errors: Finding[] = [];
  const gaps: Finding[] = [];
  const by_source = Object.fromEntries(VALUE_SOURCES.map((s) => [s, 0])) as Record<ValueSource, number>;
  const counts: CheckCounts = { values: 0, by_source, sessions: 0, steps: 0, pieces: 0, commands: 0, declared_gaps: 0 };
  const secretCounts = new Map<string, number>();
  const classification: ResolvedClassification = { built: [], method: [], autonomy: null, stack: [], labels_converted: 0 };

  const { doc, chars, error } = readDocument(input);
  let files = 0;
  const result = (): CheckResult => ({
    errors,
    gaps,
    counts,
    secrets: [...secretCounts].map(([kind, count]) => ({ kind, count })),
    size: { chars, max_chars: MAX_COMPOSED_CHARS, files, max_files: MAX_FILES_PER_DRAFT },
    classification,
  });
  const err = (code: string, path: string, message: string) => errors.push({ code, path, message });
  const gap = (code: string, path: string, message: string) => gaps.push({ code, path, message });

  if (error) {
    errors.push(error);
    return result();
  }
  if (!isObj(doc)) {
    err("not_an_object", "", "The document must be a JSON object with format, version, title and sessions.");
    return result();
  }

  // ---- what it is ---------------------------------------------------------
  if (doc.format !== FORMAT_NAME) err("wrong_format", "/format", `format must be "${FORMAT_NAME}".`);
  if (!FORMAT_VERSIONS_READ.includes(doc.version as number)) err("unsupported_version", "/version", `This server reads version ${FORMAT_VERSIONS_READ.join(" and ")}.`);
  for (const section of ["title", "sessions"]) {
    if (!(section in doc)) err("missing_section", `/${section}`, `The document has no ${section}; it is required.`);
  }
  if (Array.isArray(doc.sessions) && doc.sessions.length === 0) err("missing_section", "/sessions", "The document has no sessions; it needs at least one.");

  // ---- every string: secrets, by kind, on decoded values ------------------
  const secretPaths: Finding[] = [];
  const scan = (value: Json, path: string): void => {
    if (typeof value === "string") {
      for (const f of redactSecrets(value).findings) {
        secretCounts.set(f.kind, (secretCounts.get(f.kind) ?? 0) + f.count);
        secretPaths.push({ code: "secret_in_document", path, message: `Holds a secret (${f.kind}). Take it out before sending; it is never stored.` });
      }
    } else if (Array.isArray(value)) value.forEach((item, at) => scan(item, `${path}/${at}`));
    else if (isObj(value)) {
      let extra = 0;
      const next = () => ++extra;
      for (const [name, item] of Object.entries(value)) {
        // A property's name is the document's text too, so it is scanned; the path never carries it.
        for (const f of redactSecrets(name).findings) {
          secretCounts.set(f.kind, (secretCounts.get(f.kind) ?? 0) + f.count);
          secretPaths.push({ code: "secret_in_document", path, message: `A property name holds a secret (${f.kind}). Take it out before sending; it is never stored.` });
        }
        scan(item, `${path}/${segment(name, next)}`);
      }
    }
  };
  scan(doc, "");
  errors.push(...secretPaths);

  // ---- every value: where it came from ------------------------------------
  const values = (value: Json, path: string): void => {
    if (isValue(value)) {
      counts.values += 1;
      const source = value.source as string;
      if ((VALUE_SOURCES as readonly string[]).includes(source)) by_source[source as ValueSource] += 1;
      const hasRef = isObj(value.source_ref);
      if ((source === "quoted" || source === "read_from_file") && !hasRef) {
        err("no_source_ref", path, `A ${source === "quoted" ? "quoted" : "read from file"} value names the record it came from in source_ref.`);
      }
      if (source === "rebuilt") {
        if (hasRef) err("rebuilt_with_source_ref", path, "A rebuilt value has no source to point at: drop source_ref, or quote it from that source.");
        gap("rebuilt", path, "Rebuilt: no source held this, so it was written from memory.");
      }
      return;
    }
    if (Array.isArray(value)) value.forEach((item, at) => values(item, `${path}/${at}`));
    else if (isObj(value)) {
      let extra = 0;
      const next = () => ++extra;
      for (const [name, item] of Object.entries(value)) values(item, `${path}/${segment(name, next)}`);
    }
  };
  values(doc, "");

  // ---- keys ---------------------------------------------------------------
  const sessionKeys = new Set<string>();
  const stepKeys = new Set<string>();
  const pieceKeys = new Set<string>();
  const commandKeys = new Set<string>();
  const seen = new Set<string>();
  const claim = (key: string | null, path: string, into: Set<string>) => {
    if (key === null) return;
    if (seen.has(key)) err("duplicate_key", `${path}/key`, "This key is used twice. Every session, step, piece and setup item has its own.");
    seen.add(key);
    into.add(key);
  };

  const sessions = list(doc.sessions);
  counts.sessions = sessions.length;
  const priorSignatures = new Set<string>();
  const pieceWalk = (piece: Json, path: string, onSession: boolean) => {
    if (!isObj(piece)) return;
    counts.pieces += 1;
    claim(keyOf(piece), path, pieceKeys);
    const kind = piece.kind;
    if (kind === "command") {
      counts.commands += 1;
      const key = keyOf(piece);
      if (key) commandKeys.add(key);
      if (piece.order === null) gap("order_not_recorded", `${path}/order`, "Order not recorded: the source gave no order for this command inside its step.");
    }
    if (kind === "file") files += 1;
    if (typeof kind === "string" && !(PIECE_KINDS as readonly string[]).includes(kind)) {
      const asStep = (STEP_KINDS as readonly string[]).includes(kind) || kind === "prompt";
      err("unknown_kind", `${path}/kind`, asStep ? "A prompt, manual step or check is a step, never a piece inside one." : `Not a kind of piece. The kinds are: ${PIECE_KINDS.join(", ")}.`);
    }
    if (onSession) {
      gap("producing_step_not_recorded", path, "Producing step not recorded: the source gave no step for this piece.");
    } else if ("producing_step" in piece) {
      err("misplaced_piece", `${path}/producing_step`, "A piece inside a step was made by that step. A piece with no producing step goes on the session's pieces.");
    }
    const sig = signature(piece);
    if (piece.role === "sent" && priorSignatures.has(sig)) {
      err("input_copies_piece", path, "This input copies an earlier piece. Link to that piece by its key in links instead.");
    }
    priorSignatures.add(sig);
  };

  sessions.forEach((session, s) => {
    const sp = `/sessions/${s}`;
    if (!isObj(session)) return;
    claim(keyOf(session), sp, sessionKeys);
    if (Array.isArray(session.setup)) {
      if (session.setup.length === 0) gap("empty_setup", `${sp}/setup`, "The setup is listed with nothing in it. Leave it out, or list what was in place before the session began.");
      session.setup.forEach((item, i) => claim(keyOf(item), `${sp}/setup/${i}`, new Set()));
    }
    list(session.steps).forEach((step, t) => {
      const tp = `${sp}/steps/${t}`;
      if (!isObj(step)) return;
      counts.steps += 1;
      claim(keyOf(step), tp, stepKeys);
      const kind = step.kind;
      const command = isObj(step.command) ? step.command : null;
      if (kind === "command") {
        if (command?.requested_by === "builder") err("unknown_kind", `${tp}/kind`, "A command the builder ran by hand is a manual step with its command.");
        else err("harness_command_as_step", tp, "A command the harness ran is not a step. Put it inside the step that asked for it, as a command piece.");
      } else if (typeof kind === "string" && OUTPUT_WORDS.has(kind)) {
        err("output_as_step", tp, "An output is not a step of its own. Put it inside the step that sent or made it, as a piece.");
      } else if (typeof kind === "string" && !(STEP_KINDS as readonly string[]).includes(kind)) {
        err("unknown_kind", `${tp}/kind`, `Not a kind of step. The kinds are: ${STEP_KINDS.join(", ")}.`);
      }
      if (kind === "manual" && command?.requested_by === "harness") {
        err("harness_command_as_step", tp, "A command the harness ran is not a step. Put it inside the step that asked for it, as a command piece.");
      }
      if ((kind === "prompt" || kind === "code_prompt") && !filled(step.text)) {
        gap("step_without_prompt", tp, "This step has no prompt: the sources do not hold what was sent.");
      }
      list(step.pieces).forEach((piece, p) => pieceWalk(piece, `${tp}/pieces/${p}`, false));
    });
    list(session.pieces).forEach((piece, p) => pieceWalk(piece, `${sp}/pieces/${p}`, true));
  });

  // ---- links: every key named is a key held -------------------------------
  const anyKey = (k: string) => seen.has(k);
  const must = (value: unknown, path: string, ok: (k: string) => boolean, what: string) => {
    if (typeof value === "string" && !ok(value)) err("missing_link", path, `Names ${what} the document does not hold.`);
  };
  // LP-07: a link that says how the work fits together names its parts; it holds none, and a group says where its work came together.
  const linkIds = new Set<string>();
  const buildLink = (link: Obj, path: string) => {
    if (typeof link.id === "string") {
      if (linkIds.has(link.id)) err("duplicate_key", `${path}/id`, "Two links have this id.");
      linkIds.add(link.id);
    }
    const isStep = (k: string) => stepKeys.has(k) || pieceKeys.has(k);
    list(link.parts).forEach((part, i) => {
      if (!isObj(part)) return;
      if (part.type === "session") must(part.key, `${path}/parts/${i}/key`, (k) => sessionKeys.has(k), "a session");
      if (part.type === "step") must(part.node, `${path}/parts/${i}/node`, isStep, "a step or piece");
      if (part.type === "agent") must(part.node, `${path}/parts/${i}/node`, anyKey, "an agent");
    });
    if (isObj(link.definition)) must(link.definition.node, `${path}/definition/node`, anyKey, "a piece");
    must(link.source_session, `${path}/source_session`, (k) => sessionKeys.has(k), "a session");
    const joined = link.joined_in;
    if (joined === undefined || joined === "not_recorded") {
      if (GROUP_KINDS.has(String(link.kind))) gap("no_join", path, "A group with no join: the sources do not record where its work came together. Say so to the builder; do not add a step for it.");
    } else if (joined !== "not_applicable") must(joined, `${path}/joined_in`, isStep, "a step or piece");
  };
  list(doc.links).forEach((link, l) => {
    if (!isObj(link)) return;
    if ("kind" in link) return buildLink(link, `/links/${l}`);
    must(link.from, `/links/${l}/from`, (k) => pieceKeys.has(k), "a piece");
    must(link.to, `/links/${l}/to`, (k) => stepKeys.has(k) || pieceKeys.has(k), "a step or piece");
  });
  list(doc.parts).forEach((part, p) => {
    if (!isObj(part)) return;
    list(part.sessions).forEach((k, i) => must(k, `/parts/${p}/sessions/${i}`, (key) => sessionKeys.has(key), "a session"));
  });
  list(doc.gaps).forEach((g, i) => {
    counts.declared_gaps += 1;
    if (isObj(g)) must(g.where, `/gaps/${i}/where`, anyKey, "a key");
    gap("declared", `/gaps/${i}`, "Listed by the document as something its sources do not record.");
  });
  const result_ = isObj(doc.result) ? doc.result : null;
  list(result_?.files).forEach((k, i) => must(k, `/result/files/${i}`, (key) => pieceKeys.has(key), "a piece"));
  if (!result_ || (!filled(result_.url) && list(result_.files).length === 0)) {
    gap("no_result_link", result_ ? "/result" : "", "No result link: the result has no address and points at no piece.");
  }
  sessions.forEach((session, s) => {
    if (!isObj(session)) return;
    const walkPieces = (pieces: Json[], base: string) =>
      pieces.forEach((piece, p) => {
        if (!isObj(piece)) return;
        const pp = `${base}/${p}`;
        const text = isObj(piece.text) ? piece.text : null;
        const plan = text && isObj(text.plan) ? text.plan : null;
        if (plan) must(plan.revision_of, `${pp}/text/plan/revision_of`, (k) => pieceKeys.has(k), "a piece");
        const workflow = isObj(piece.workflow) ? piece.workflow : null;
        if (workflow) {
          const nodes = new Set(list(workflow.nodes).map(keyOf).filter((k): k is string => k !== null));
          list(workflow.edges).forEach((e, i) => {
            if (!isObj(e)) return;
            must(e.from, `${pp}/workflow/edges/${i}/from`, (k) => nodes.has(k), "a node of this workflow");
            must(e.to, `${pp}/workflow/edges/${i}/to`, (k) => nodes.has(k), "a node of this workflow");
          });
          list(workflow.to_use).forEach((u, i) => {
            if (isObj(u)) must(u.where, `${pp}/workflow/to_use/${i}/where`, (k) => nodes.has(k), "a node of this workflow");
          });
        }
      });
    list(session.steps).forEach((step, t) => {
      if (!isObj(step)) return;
      list(step.tried_with).forEach((k, i) => must(k, `/sessions/${s}/steps/${t}/tried_with/${i}`, (key) => commandKeys.has(key), "a command"));
      walkPieces(list(step.pieces), `/sessions/${s}/steps/${t}/pieces`);
    });
    walkPieces(list(session.pieces), `/sessions/${s}/pieces`);
  });

  // ---- classification: ids are stored; a label is turned into its id -------
  // The ids named in a message are the taxonomy's own, never the document's text.
  const cls = isObj(doc.classification) ? doc.classification : null;
  for (const facet of CLASSIFICATION_FACETS) {
    const written = facet === "autonomy" ? (cls?.autonomy !== undefined ? [cls.autonomy] : []) : list(cls?.[facet]);
    written.forEach((value, i) => {
      const path = facet === "autonomy" ? "/classification/autonomy" : `/classification/${facet}/${i}`;
      if (!isValue(value) || typeof value.value !== "string") return;
      const found = resolveClassification(facet, value.value);
      if ("id" in found) {
        if (found.fromLabel) classification.labels_converted += 1;
        if (facet === "autonomy") classification.autonomy = found.id;
        else if (!classification[facet].includes(found.id)) classification[facet].push(found.id);
      } else if ("ambiguous" in found) {
        gap("classification_ambiguous", path, `This label names more than one ${facet} value: ${found.ambiguous.join(", ")}. Write the id.`);
      } else {
        gap("classification_unmatched", path, `This matches no ${facet} value. Write an id from the guide's table or classification.json, or leave it out.`);
      }
    });
  }

  // ---- size ---------------------------------------------------------------
  if (chars > MAX_COMPOSED_CHARS) err("too_large", "", `The document is ${chars.toLocaleString("en-GB")} characters; the limit is ${MAX_COMPOSED_CHARS.toLocaleString("en-GB")}. Send the rest as a second draft.`);
  if (files > MAX_FILES_PER_DRAFT) err("too_many_files", "", `The document holds ${files} files; a draft holds at most ${MAX_FILES_PER_DRAFT}.`);

  // ---- the schema, last: a path a named error already covers is not repeated
  const named = errors.map((e) => e.path).filter((p) => p !== "");
  for (const problem of validateJson(doc, FORMAT_SCHEMA as Schema)) {
    if (named.some((p) => problem.path === p || problem.path.startsWith(`${p}/`))) continue;
    if (problem.message === "is required" && ["/title", "/sessions"].includes(problem.path)) continue;
    err("schema", problem.path, `${problem.path || "The document"} ${problem.message}.`);
  }

  return result();
}
