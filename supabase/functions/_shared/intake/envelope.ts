// =============================================================================
// NeoScale — the canonical proposal envelope (NS-P20a)
// =============================================================================
// One source of truth for the shape every intake reader returns. These
// declarations were MOVED here from supabase/functions/parse-transcript/parse.ts
// — NS-P13 wrote them, NS-P13's meanings are unchanged, and parse-transcript
// still exports every one of them by its original name, from parsers/transcript.ts.
// Nothing was redefined and nothing was renamed.
//
// WHY GENERICS. NS-P13 declared `source: "transcript"` and NS-P20 declared
// `source: "lovable"`, which is the only field in the whole envelope that is
// supposed to vary per reader — plus `detected_format`, which names a shape only
// its own reader knows, and `kind`, which NS-P13 fixed to "prompt" while NS-P20
// also emits "deploy" and "breakage". Parameterising exactly those three and
// nothing else lets each reader keep its own narrow literal types while the
// other twenty-odd fields are declared once. Every parameter defaults to
// `string`, so a caller that does not care — intake.ts does not — reads the
// envelope with no type arguments at all.
//
// These are types. They are erased at compile time, carry no runtime code, and
// import nothing.
// =============================================================================

/**
 * {source, session_id, index} — the shape build_nodes.source_ref already holds.
 *
 * `index` is the turn or message this item was read out of, counted across both
 * speakers from 1. `source` is the reader's own discriminator, and is the one
 * value a client could branch on. intake.ts types it as `string` and does not.
 */
export interface SourceRef<Source extends string = string> {
  source: Source;
  session_id: string;
  index: number;
  /** MC-11: the bundle entry the record was read from ("session.jsonl", "subagents/agent-a.jsonl"). */
  entry?: string;
  /** MC-11: the record's own id in the source (a Claude Code uuid, a Codex call_id), when it has one. */
  record_id?: string;
  /** MC-11: the record's line in its entry, counted from 1. */
  record_index?: number;
}

/**
 * MC-11: something that changed for the rest of the session, at the turn it
 * was recorded: the model, the folder it worked in, the branch, the harness
 * version, the approval or sandbox setting, the reasoning effort, a compaction.
 * Never a step: the step's own turn says where it falls.
 */
export interface SessionEvent {
  /** The turn it was recorded at, as `SourceRef.index` counts turns; 0 before the first. */
  turn: number;
  /**
   * `ran_as`: the model that answered, from here on, when it was not the one asked for (null: it is the one asked for again).
   */
  kind: "model" | "ran_as" | "cwd" | "branch" | "version" | "approval" | "sandbox" | "effort" | "permission_mode" | "compaction";
  /** The value as the source wrote it; for a folder, its last name only. Null for a compaction. */
  value: string | null;
  at: string | null;
}

/**
 * SW-04: a file, image or pasted block that travelled with a message, as the
 * export records it. Carried as data beside the turn's text, which keeps
 * whatever markers the reader writes there, so a client that does not read
 * `items` sees exactly what it saw before.
 *
 *   sent   the builder sent it with this message
 *   made   the harness wrote or returned it in answer to this message
 *   loose  the reader cannot tell which message it belongs to; it sits on the
 *          turn it was found on, and the client asks rather than guesses
 */
export interface ProposedItem {
  role: "sent" | "made" | "loose";
  name: string;
  /** The text the export carried for it (a Claude.ai attachment's extracted_content); null when it carried none. */
  text: string | null;
  mime: string | null;
  size: number | null;
  /**
   * SW-04a: SHA-256 of the content the export carried (`content-hash.ts`), as
   * lowercase hex, taken before any text is cut; null when it carried none.
   * Our own hash, never an id the export gives. Two items of one build with the
   * same hash are the same file sent again; a name alone never matches.
   */
  hash: string | null;
}

/**
 * RT-10: a tool the harness called in answer to a message, by the name the
 * source wrote. Names only: never an argument, never a result. The site matches
 * a name to its registry; a reader knows none of it.
 */
export interface ProposedToolCall {
  name: string;
  calls: number;
  /** The MCP server (or the harness's own word for one, "extension") it went through, when the source says. */
  server?: string;
  /** Not one of the harness's own tools, and the source does not say how it was reached. */
  outside?: true;
  /** The subagent that called it, when the step's own harness did not. */
  subagent?: string;
}

/**
 * RT-10: how a session was captured, for the person importing it. Never shown
 * to a reader and never a grade.
 */
export interface ProposedCapture {
  /** The harness it ran in, by the site's registry id (`_shared/clients.ts`); null when the file does not say. */
  harness: string | null;
  kind: "export_file" | "session_log" | "paste" | "share_page";
  /** The reader's own name for the shape it read. */
  format: string;
  /** The version the export was written by, as it says; null when it says none. */
  version: string | null;
}

/** Maps to a build_events row. `ordinal` is renumbered against the build on write. */
export interface ProposedEvent<
  Source extends string = string,
  Kind extends string = string,
> {
  ordinal: number;
  kind: Kind;
  visibility: "folded";
  occurred_at: string | null;
  payload: { text: string; response_summary: string | null; items?: ProposedItem[]; tools?: ProposedToolCall[] };
  source_ref: SourceRef<Source>;
  inferred: boolean;
  inferred_reason: string | null;
}

/** Maps to a build_nodes row. `local_id` is a handle within one response only. */
export interface ProposedNode<Source extends string = string> {
  /** Local handle only. The client maps it to a uuid on materialisation. */
  local_id: string;
  /** A node_types.key. Never a value absent from the registry. */
  type: string;
  title: string | null;
  note: string | null;
  payload: Record<string, unknown>;
  source_ref: SourceRef<Source>;
  inferred: boolean;
  inferred_reason: string | null;
}

/** A proposed builds column value — title and outcome are not nodes. */
export interface ProposedField<Source extends string = string> {
  value: string;
  source_ref: SourceRef<Source>;
  inferred: boolean;
  inferred_reason: string | null;
}

export interface ParseWarning {
  code: string;
  message: string;
}

/**
 * Everything a creator needs to judge the proposal before accepting any of it.
 *
 * turn_count / user_turn_count / assistant_turn_count keep their transcript
 * names whatever the source calls them: renaming per reader would fork the
 * envelope, and the client reads them by name.
 */
export interface ParseSummary<
  Format extends string = string,
  Source extends string = string,
> {
  session_id: string;
  source_hint: string | null;
  detected_format: Format;
  detected_labels: { user: string[]; assistant: string[] };
  turn_count: number;
  user_turn_count: number;
  assistant_turn_count: number;
  event_count: number;
  node_count: number;
  character_count: number;
  line_count: number;
  proposed_title: ProposedField<Source> | null;
  proposed_outcome: ProposedField<Source> | null;
}

export interface ParseResult<
  Format extends string = string,
  Source extends string = string,
  Kind extends string = string,
> {
  events: ProposedEvent<Source, Kind>[];
  nodes: ProposedNode<Source>[];
  summary: ParseSummary<Format, Source>;
  warnings: ParseWarning[];
  /** RT-10: where it came from and which version of the export was read. Absent from readers that do not say. */
  capture?: ProposedCapture;
  /** MC-11: session changes with their turn, from readers that record them. Absent otherwise. */
  session_events?: SessionEvent[];
  /** LP-07: where the session worked and what started it, as the source records it. Absent when it says none of it. */
  place?: ProposedPlace;
  /** LP-07: what the source records starting another turn by itself: a hook, the harness's own loop, a scheduled task or a script. */
  repeats?: ProposedRepeat[];
  /** LP-07: the agents each step started, by the setup the call named. Counted from the calls, so an agent whose log was not sent counts too. */
  started?: ProposedStart[];
  /**
   * MC-12: the other branches the source holds (an edit, a regeneration, a
   * rewind), offered in review and never read as prompts that followed. Absent
   * from readers whose sources have none.
   */
  branches?: ProposedBranch[];
  /**
   * MC-12: the source's own operations, in order, apart from the conversation
   * rebuilt from them (Gemini CLI's `$set`, `$patch`, `$rewindTo`). Ids and
   * operation names only, never text.
   */
  source_history?: SourceOperation[];
  /**
   * MC-13: pieces of posted builds the source says it copied, read from the
   * `openbuilds-reuse` manifests it carries (reuse.ts). The review shows each
   * and asks the builder what they changed. Absent when it carries none.
   */
  reuse?: ReuseCredit[];
}

/**
 * LP-07: a session's place beside others. A folder is its last name only. A
 * branch is said and proves nothing: `worktree` is set only when the folder or
 * a list of worktrees says that the session had a copy of its own.
 */
export interface ProposedPlace {
  /** The session's id in its harness. */
  log?: string;
  repository?: string;
  worktree?: string;
  branch?: string;
  /** LP-08: its own name in the team it was started in. */
  agent?: string;
  /** What the record says started it: another session's `log`, or "team:" and the team's name. */
  launched_from?: string;
  /** Its first and last recorded times, as UTC. Absent when any of them does not say its zone. */
  from?: string;
  to?: string;
}

/** LP-07: something that started another turn by itself. `turns` are the steps it went round in, by `source_ref.index`. */
export interface ProposedRepeat {
  by: "hook" | "loop" | "schedule" | "script";
  /** The hook's event, the harness's command or the script's file name. */
  name: string | null;
  turns: number[];
  /** How many times it started one. */
  times: number;
  /**
   * LP-08: what the import holds that sets it up: a piece (a settings file, a script), by its local id, or the step it was set up in
   * (`/loop`, a scheduled task), by its turn. Absent when the import holds neither.
   */
  defined_by?: { piece: string } | { turn: number };
}

/** LP-07: agents one step started from one setup. */
export interface ProposedStart {
  turn: number;
  /** The setup's name as the call gives it; null when it names none. */
  setup: string | null;
  agents: number;
  /** LP-08: how many of them were started after a plan written in the same step. */
  after_plan?: number;
}

/**
 * MC-13: one piece an `openbuilds-reuse` v1 manifest names. A claim the
 * builder confirms in review; it never assigns authorship by itself.
 */
export interface ReuseCredit {
  build_id: string;
  piece_id: string;
  /** The build's page on the site, as the manifest gives it. */
  canonical_url: string;
  creator_handle: string | null;
  title: string | null;
  build_title: string | null;
  /** SHA-256 of the piece as it was exported, lowercase hex. */
  content_sha256: string;
  exported_at: string | null;
}

/**
 * MC-12: a branch the source kept beside the one read as the session.
 *
 *   edit          the person changed a message; the branch is the earlier wording and what followed it
 *   regeneration  another answer to the same message
 *   rewind        the harness was rewound to before this message; the branch is what was removed
 *   alternative   a leaf the source does not mark as current, when it marks none
 */
export interface ProposedBranch {
  kind: "edit" | "regeneration" | "rewind" | "alternative";
  /** The conversation it belongs to, as the source names it, when a file holds several. */
  conversation: string | null;
  /** The last turn of the session read that the branch shares; 0 when it leaves before the first. */
  from_turn: number;
  /** The person's messages on the branch, in order, as the source holds them. */
  prompts: { text: string; at: string | null; record_id: string | null }[];
  /** Replies on the branch, counted. */
  replies: number;
}

/** MC-12: one operation of the source, as recorded. */
export interface SourceOperation {
  /** The line it was read from, counted from 1. */
  record_index: number;
  op: "message" | "set" | "checkpoint" | "patch" | "remove" | "order" | "rewind" | "metadata" | "unknown";
  /** The message ids it names, when it names any. */
  ids?: string[];
}

export interface ParseOptions {
  /** Identifies this paste or drop. Recorded in every source_ref. */
  session_id: string;
  source_hint?: string | null;
}

/**
 * The name the substrate uses for a ParseResult when it is being passed around
 * as a whole rather than read field by field. Same type, clearer at a call site.
 */
export type Envelope<
  Format extends string = string,
  Source extends string = string,
  Kind extends string = string,
> = ParseResult<Format, Source, Kind>;
