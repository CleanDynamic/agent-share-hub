// =============================================================================
// buildgallery — the ChatGPT export reader (MC-12)
// =============================================================================
// Reads ChatGPT's account export: the conversations JSON in the archive the
// builder downloads from Settings, Data controls. Research 02, sections 3 and
// 9.3 is the specification. The export route is official; the graph inside it
// is observed, not a published contract, so this reads a family and keeps
// what it does not know counted.
//
// FOUND BY CONTENT, NEVER BY NAME. A newer export splits the conversations
// across numbered files. Every entry of the bundle is looked at, and any whose
// content is an array of conversations carrying `mapping` is read, in bundle
// order. A file's name decides nothing.
//
// ONE PATH, WALKED BACKWARDS. A conversation is a graph: `mapping[id]` holds a
// node with a `parent` and a `message`. The session is the path from
// `current_node` back to the root by `parent`, then reversed. `children` is
// never read: some variants do not write it. A missing pointer, a cycle or a
// path past MAX_DEPTH stops the walk where it breaks, counted.
//
// EVERY OTHER LEAF IS A BRANCH. An edit and a regeneration are siblings in the
// graph. Each leaf the path does not reach is kept as a branch, from the last
// turn it shares, for the builder to choose in review; it is never read as
// prompts that came after. With no `current_node` the latest leaf is read,
// marked as inferred, and the others are offered beside it.
//
// WHAT IS A PROMPT. A user-role message the export does not hide. A message
// with a null body is structure. Tool activity (an assistant message to a
// recipient other than "all", or a tool-role message) is counted, never read
// as prose. An object-valued part is never written as "[object Object]": an
// image is a reference, counted, and text parts are kept.
//
// ATTACHMENTS ARE REFERENCES until their bytes are in the bundle. Each is an
// item of its message with its name and type; it gets a hash only when an
// entry of the bundle is named for its id.
//
// Cost, effort and tokens are not in this source and nothing stands in for
// them. Hidden project instructions are not inferred.
// =============================================================================

import type { ParseOptions, ParseResult, ProposedBranch, ProposedItem } from "../envelope.ts";
import type { BundleEntry } from "../bundle.ts";
import { entryText } from "../bundle.ts";
import { mark } from "../inferred.ts";
import { bundleOf, detection, emptyReading, noteLoss, READ_OUTCOME, readerResult } from "../reader.ts";
import { lossWarnings } from "../losses.ts";
import type { Detection, IntakeFile, IntakeReader, ReaderReading, ReaderResult, SchemaProvenance } from "../reader.ts";
import { SessionDraft } from "./pieces.ts";

export const READER_VERSION = "1.0.0";

const SOURCE = "chatgpt";
type Source = typeof SOURCE;
type DetectedFormat = "chatgpt_export";

export const SCHEMA_PROVENANCE: SchemaProvenance[] = [
  {
    format: "chatgpt_export",
    source:
      "ChatGPT's account export (Settings, Data controls, Export): conversations JSON, one file or numbered files, each an array of conversations with mapping, parent pointers and current_node (research 02, sections 3 and 9.3; OpenAI help article 7260999)",
    identifier: null,
    read_on: "2026-12-19",
  },
];

/** A path longer than this is broken, not deep. */
export const MAX_DEPTH = 10_000;

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Epoch seconds (the export's clock) as ISO, or null. */
function timeOf(v: unknown): string | null {
  if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) return null;
  const d = new Date(v * 1000);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

const isConversation = (v: unknown): v is Rec => isRec(v) && isRec(v.mapping);

/** The conversations in one entry, or null when it holds none. */
function conversationsIn(text: string): Rec[] | null {
  const t = text.trimStart();
  if (!t.startsWith("[") && !t.startsWith("{")) return null;
  let root: unknown;
  try {
    root = JSON.parse(text);
  } catch {
    return null;
  }
  const list = Array.isArray(root) ? root : [root];
  const found = list.filter(isConversation);
  return found.length > 0 ? found : null;
}

interface GraphNode {
  id: string;
  parent: string | null;
  message: Rec | null;
}

/** The text a person or the assistant wrote, from typed parts; objects are never stringified. */
function partsOf(message: Rec): { text: string; images: number; other: number } {
  const content = isRec(message.content) ? message.content : {};
  const type = str(content.content_type) ?? "";
  let images = 0;
  let other = 0;
  const texts: string[] = [];
  if (type === "text" || type === "multimodal_text") {
    for (const part of arr(content.parts)) {
      if (typeof part === "string") {
        if (part !== "") texts.push(part);
      } else if (isRec(part)) {
        if (str(part.content_type) === "image_asset_pointer" || typeof part.asset_pointer === "string") images += 1;
        else if (typeof part.text === "string") texts.push(part.text);
        else other += 1;
      }
    }
  } else if (typeof content.text === "string") {
    texts.push(content.text);
  } else {
    other += 1;
  }
  return { text: texts.join("\n\n"), images, other };
}

/** The namespaces of ChatGPT's own tools: a call to any other `name.tool` went to an app. */
const OWN_TOOLS = new Set([
  "python", "python_user_visible", "web", "browser", "dalle", "t2uay3k", "image_gen", "bio", "canmore", "file_search", "myfiles_browser", "container", "automations", "guardian_tool",
  "api_tool", "research_kickoff_tool", "gizmo_editor", "user_info", "summary_reader", "personal_context", "computer", "msearch", "a8km123", "clarify", "agents",
]);

const hidden = (message: Rec): boolean => {
  const meta = isRec(message.metadata) ? message.metadata : {};
  return meta.is_visually_hidden_from_conversation === true || meta.is_user_system_message === true;
};

const roleOf = (message: Rec): string => str(isRec(message.author) ? message.author.role : null) ?? "";

/** What a message is, for the session: a prompt, a reply, tool activity, or structure. */
function kindOf(message: Rec | null): "prompt" | "reply" | "tool" | "structure" | "hidden" {
  if (!message) return "structure";
  const role = roleOf(message);
  if (hidden(message)) return "hidden";
  if (role === "user") return "prompt";
  if (role === "assistant") {
    const recipient = str(message.recipient);
    const type = isRec(message.content) ? str(message.content.content_type) : null;
    if ((recipient !== null && recipient !== "all") || type === "code") return "tool";
    if (type === "thoughts" || type === "reasoning_recap") return "hidden";
    return "reply";
  }
  if (role === "tool") return "tool";
  return "hidden"; // system and anything newer: not the person's words, not prose to them
}

/** Walks `parent` back from `from`; stops at a missing pointer, a cycle or MAX_DEPTH. */
function walkBack(nodes: Map<string, GraphNode>, from: string, reading: ReaderReading): string[] {
  const path: string[] = [];
  const seen = new Set<string>();
  let at: string | null = from;
  while (at !== null) {
    if (seen.has(at)) {
      noteLoss(reading, "graph_cycle");
      break;
    }
    if (path.length >= MAX_DEPTH) {
      noteLoss(reading, "graph_too_deep");
      break;
    }
    const node = nodes.get(at);
    if (!node) {
      noteLoss(reading, "graph_pointer_missing");
      break;
    }
    seen.add(at);
    path.push(at);
    at = node.parent;
  }
  return path.reverse();
}

function graphOf(conversation: Rec): Map<string, GraphNode> {
  const nodes = new Map<string, GraphNode>();
  for (const [key, value] of Object.entries(conversation.mapping as Rec)) {
    if (!isRec(value)) continue;
    const id = str(value.id) ?? key;
    nodes.set(id, { id, parent: str(value.parent), message: isRec(value.message) ? value.message : null });
  }
  return nodes;
}

/** Leaves, found by inverting `parent` (never by reading `children`). */
function leavesOf(nodes: Map<string, GraphNode>): string[] {
  const parents = new Set<string>();
  for (const node of nodes.values()) if (node.parent !== null) parents.add(node.parent);
  return [...nodes.keys()].filter((id) => !parents.has(id));
}

const createdAt = (node: GraphNode | undefined): number => {
  const t = node?.message?.create_time;
  return typeof t === "number" && Number.isFinite(t) ? t : -Infinity;
};

/** Attachments named in a message's metadata, as items; a hash only when the bundle holds the bytes. */
function itemsOf(message: Rec, role: ProposedItem["role"], entries: readonly BundleEntry[], reading: ReaderReading): ProposedItem[] {
  const meta = isRec(message.metadata) ? message.metadata : {};
  const items: ProposedItem[] = [];
  for (const a of arr(meta.attachments)) {
    if (!isRec(a)) continue;
    const id = str(a.id);
    const name = str(a.name) ?? id ?? "attachment";
    // The export's own files are named for the attachment's id; look inside the bundle and nowhere else.
    const bytes = id ? entries.find((e) => e.name === id || e.name.startsWith(`${id}-`) || e.name.endsWith(`/${id}`) || e.name.includes(`/${id}-`)) : undefined;
    if (!bytes) noteLoss(reading, "attachment_bytes_not_supplied");
    items.push({
      role,
      name,
      text: null,
      mime: str(a.mime_type) ?? str(a.mimeType),
      size: bytes ? bytes.bytes.length : typeof a.size === "number" ? a.size : null,
      hash: bytes ? bytes.hash : null,
    });
  }
  return items;
}

export function parseChatGpt(file: IntakeFile, options: ParseOptions): { envelope: ParseResult<DetectedFormat, Source, "prompt">; reading: ReaderReading; sessionId: string | null; recognised: boolean } {
  const bundle = bundleOf(file);
  const reading = emptyReading();
  const draft = new SessionDraft<Source>(SOURCE, options.session_id, "ChatGPT", reading);
  const branches: ProposedBranch[] = [];
  const conversations: { conv: Rec; entry: string }[] = [];
  for (const entry of bundle.entries) {
    const found = conversationsIn(entryText(entry));
    if (found) for (const conv of found) conversations.push({ conv, entry: entry.name });
  }
  let files = new Set(conversations.map((c) => c.entry)).size;
  if (conversations.length === 0) {
    const found = conversationsIn(file.text);
    if (found) for (const conv of found) conversations.push({ conv, entry: bundle.selected[0] ?? "conversations.json" });
    files = conversations.length > 0 ? 1 : 0;
  }

  let tool = 0;
  let images = 0;
  let otherParts = 0;
  let hiddenCount = 0;
  let inferredPaths = 0;
  let firstTitle: string | null = null;
  let firstTitleIndex = 0;
  const spans: string[] = [];

  for (const { conv, entry } of conversations) {
    const nodes = graphOf(conv);
    const convId = str(conv.conversation_id) ?? str(conv.id);
    const title = str(conv.title);
    const leaves = leavesOf(nodes);
    let end = str(conv.current_node);
    let inferred = false;
    if (end === null || !nodes.has(end)) {
      if (end !== null) noteLoss(reading, "graph_pointer_missing");
      // No marked endpoint: the latest leaf is a guess, said so; every other leaf is offered.
      end = [...leaves].sort((a, b) => createdAt(nodes.get(b)) - createdAt(nodes.get(a)))[0] ?? null;
      inferred = end !== null;
      if (inferred) inferredPaths += 1;
    }
    if (end === null) continue;
    const path = walkBack(nodes, end, reading);
    const onPath = new Set(path);
    const turnAt = new Map<string, number>();
    const startTurn = draft.turn;
    if (firstTitle === null && title) {
      firstTitle = title;
      firstTitleIndex = draft.turn + 1;
    }

    let asked = false;
    for (const id of path) {
      const message = nodes.get(id)?.message ?? null;
      const kind = kindOf(message);
      if (message && kind === "prompt") {
        const parts = partsOf(message);
        images += parts.images;
        otherParts += parts.other;
        draft.prompt(parts.text, timeOf(message.create_time), { entry, record_id: id });
        const step = draft.openStep;
        if (step) {
          const items = itemsOf(message, "sent", bundle.entries, reading);
          if (items.length > 0) step.payload.items = items;
          if (inferred) Object.assign(step, mark("This export marks no current branch; the branch whose last message is latest was read, and the others are offered beside it."));
        }
        asked = true;
      } else if (message && kind === "reply") {
        const parts = partsOf(message);
        images += parts.images;
        otherParts += parts.other;
        // RT-10: the model that answered, when the export names it.
        const model = isRec(message.metadata) ? str(message.metadata.model_slug) : null;
        if (model) draft.session("model", model, timeOf(message.create_time));
        draft.reply(parts.text);
        const step = draft.openStep;
        if (step && asked) {
          const made = itemsOf(message, "made", bundle.entries, reading);
          if (made.length > 0) step.payload.items = [...(step.payload.items ?? []), ...made];
        }
      } else if (kind === "tool") {
        tool += 1;
        // RT-10: the tool a message was sent to, by name. Its answer is the same call.
        const to = message && roleOf(message) === "assistant" ? str(message.recipient) : null;
        if (to && to !== "all") draft.tool(to, { outside: to.includes(".") && !OWN_TOOLS.has(to.split(".")[0]) });
      }
      else if (kind === "hidden") hiddenCount += 1;
      turnAt.set(id, draft.turn);
    }
    spans.push(`"${title ?? "untitled"}" (turns ${startTurn + 1}-${draft.turn})`);

    // Every leaf the path does not reach is a branch, from the last turn it shares with the path.
    for (const leaf of leaves) {
      if (onPath.has(leaf)) continue;
      const branchPath = walkBack(nodes, leaf, emptyReading());
      let forkIndex = -1;
      for (let i = branchPath.length - 1; i >= 0; i -= 1) {
        if (onPath.has(branchPath[i])) {
          forkIndex = i;
          break;
        }
      }
      const fork = forkIndex >= 0 ? branchPath[forkIndex] : null;
      const own = branchPath.slice(forkIndex + 1);
      const prompts = own
        .map((id) => nodes.get(id)?.message ?? null)
        .filter((m): m is Rec => m !== null && kindOf(m) === "prompt")
        .map((m) => ({ text: partsOf(m).text, at: timeOf(m.create_time), record_id: str(m.id) }));
      const replies = own.filter((id) => kindOf(nodes.get(id)?.message ?? null) === "reply").length;
      if (prompts.length === 0 && replies === 0) continue; // structure only
      const firstOwn = nodes.get(own[0] ?? "")?.message ?? null;
      branches.push({
        kind: inferred ? "alternative" : firstOwn && kindOf(firstOwn) === "prompt" ? "edit" : "regeneration",
        conversation: convId ?? title,
        from_turn: fork ? (turnAt.get(fork) ?? startTurn) : startTurn,
        prompts,
        replies,
      });
    }
  }
  draft.finish();

  if (tool > 0) noteLoss(reading, "tool_activity_not_carried", tool);
  if (images > 0) {
    noteLoss(reading, "image_reference_only", images);
    reading.missing_references.push(`${images} ${images === 1 ? "image is" : "images are"} named in the messages and not in the bundle.`);
  }
  if (otherParts > 0) noteLoss(reading, "unknown_part", otherParts);
  const missingFiles = reading.known_losses.find((l) => l.code === "attachment_bytes_not_supplied")?.count ?? 0;
  if (missingFiles > 0) reading.missing_references.push(`${missingFiles} ${missingFiles === 1 ? "attachment is" : "attachments are"} named and not supplied.`);
  if (conversations.length > 0) {
    reading.recognition.push(`ChatGPT export: ${conversations.length} ${conversations.length === 1 ? "conversation" : "conversations"} in ${files} ${files === 1 ? "file" : "files"}, read by content.`);
    reading.recognition.push(`${draft.stepCount} prompts on the current branch${branches.length > 0 ? `, ${branches.length} other ${branches.length === 1 ? "branch" : "branches"} offered in review` : ""}.`);
    if (tool > 0) reading.recognition.push(`${tool} tool ${tool === 1 ? "message" : "messages"} counted, not read as prose.`);
    if (hiddenCount > 0) reading.recognition.push(`${hiddenCount} hidden or system ${hiddenCount === 1 ? "message was" : "messages were"} not the person's words.`);
  }
  if (inferredPaths > 0) reading.grouping_doubts.push(`${inferredPaths} ${inferredPaths === 1 ? "conversation marks" : "conversations mark"} no current branch: the latest leaf was read and the others are offered.`);
  if (conversations.length > 1) {
    reading.grouping_doubts.push(`${conversations.length} conversations in one send: every turn is proposed, in the order the export holds them: ${spans.join("; ")}.`);
  }

  const warnings = lossWarnings(reading);
  const single = conversations.length === 1 ? conversations[0].conv : null;
  return {
    envelope: {
      events: draft.events,
      nodes: draft.nodes,
      summary: {
        session_id: options.session_id,
        source_hint: options.source_hint ?? null,
        detected_format: "chatgpt_export",
        detected_labels: { user: ["user"], assistant: ["assistant"] },
        turn_count: draft.turn,
        user_turn_count: draft.userTurns,
        assistant_turn_count: draft.assistantTurns,
        event_count: draft.events.length,
        node_count: draft.nodes.length,
        character_count: file.text.length,
        line_count: file.text === "" ? 0 : file.text.split("\n").length,
        proposed_title: firstTitle
          ? {
            value: firstTitle,
            source_ref: { source: SOURCE, session_id: options.session_id, index: firstTitleIndex },
            ...mark(conversations.length === 1 ? null : `This send held ${conversations.length} conversations and this is the first one's own title, not a title for all of them.`),
          }
          : null,
        proposed_outcome: null,
      },
      capture: { harness: "chatgpt", kind: "export_file", format: "chatgpt_export", version: null },
      warnings,
      ...(branches.length > 0 ? { branches } : {}),
    },
    reading,
    sessionId: single ? str(single.conversation_id) ?? str(single.id) : null,
    recognised: conversations.length > 0 && draft.events.length > 0,
  };
}

export const chatgptReader: IntakeReader<DetectedFormat, Source, "prompt"> = {
  id: SOURCE,
  label: "ChatGPT export",
  version: READER_VERSION,
  provenance: SCHEMA_PROVENANCE,

  detect(file: IntakeFile): Detection {
    const bundle = bundleOf(file);
    let count = 0;
    let withCurrent = 0;
    for (const entry of bundle.entries) {
      const found = conversationsIn(entryText(entry));
      if (!found) continue;
      count += found.length;
      withCurrent += found.filter((c) => typeof c.current_node === "string").length;
    }
    if (count === 0) return detection(0, "No conversations carrying mapping.");
    return detection(withCurrent > 0 ? 0.95 : 0.85, `${count} ${count === 1 ? "conversation" : "conversations"} carrying mapping${withCurrent > 0 ? " and current_node" : ""}`);
  },

  parse(file: IntakeFile, options: ParseOptions): ReaderResult<DetectedFormat, Source, "prompt"> {
    const read = parseChatGpt(file, options);
    return readerResult(chatgptReader, read.recognised ? READ_OUTCOME.SESSION : READ_OUTCOME.UNRECOGNISED, read.envelope, read.sessionId, read.reading);
  },
};
