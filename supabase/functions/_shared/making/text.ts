/* RE-12, RE-13, RE-14: a step someone is making, as the text they give their AI. PURE: no imports but its own types, so the page and
 * the connector hand over the same words.
 *
 * What the builder wrote is never reworded: their prompt is given whole between fences, with the variables the person filled in, and
 * a variable left blank stays `{name}`. Anything that can't be text is named, with where it is, never left out quietly. */
import { CHECK_STEP, type CopiedPiece, type MakingFrame, type StepPiece } from "./types.ts";

type Payload = Record<string, unknown>;

/** `{name}` as the composer writes a variable (src/lib/build/tileExtras.ts, VARIABLE; a test holds the two together). */
export const VARIABLE = /\{\s*([A-Za-z_][A-Za-z0-9_ .-]{0,59}?)\s*\}/g;

/** A value whose name says it is a key is never kept: the database's own rule (set_making). */
export const KEY_NAMED = /(secret|passw|token|credential|api[ _-]?key|private[ _-]?key|access[ _-]?key|[_-]key$)/i;

/** The variable names in a text, each once, in order. */
export function variablesIn(text: string): string[] {
  const seen = new Set<string>();
  for (const match of text.matchAll(VARIABLE)) seen.add(match[1]);
  return [...seen];
}

/** The text with each variable that has a value filled in, and nothing else changed. */
export const fillVariables = (text: string, values: Readonly<Record<string, string>>): string =>
  text.replace(VARIABLE, (whole, name: string) => (Object.prototype.hasOwnProperty.call(values, name) && values[name].trim() !== "" ? values[name] : whole));

/** `text` with each value as its variable. Shorter than three characters is too short to be told from the words round it. */
export function withoutValues(text: string, values: readonly { name: string; value: string }[]): string {
  let out = text;
  for (const { name, value } of [...values].sort((a, b) => b.value.length - a.value.length)) {
    if (value.length < 3) continue;
    const literal = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${literal}(?![\\p{L}\\p{N}])`, "giu"), () => `{${name}}`);
  }
  return out;
}

/** A fence longer than any run of backticks in the text, so the text comes through whole. */
export function fenced(text: string, info = ""): string {
  const longest = Math.max(2, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const marks = "`".repeat(longest + 1);
  return `${marks}${info}\n${text}\n${marks}`;
}

/** A name on one line. */
export const nameLine = (text: string | null | undefined): string => (text ?? "").replace(/\s+/g, " ").trim();

const str = (value: unknown): string => (typeof value === "string" ? value : "");
const isRecord = (value: unknown): value is Payload => Boolean(value) && typeof value === "object" && !Array.isArray(value);

/** The fields that hold a piece's own words, in the order they are looked for. */
const WORDS = ["text", "system_prompt", "source", "code", "content", "template", "prompt", "body"] as const;

/** Bookkeeping the page never shows: where a piece sits and what it points at. */
export const KEPT_BACK = new Set(["session", "order", "step", "uses", "changes", "variables", "from_steps", "sent_with", "dismissed", "is_gap", "sample_public", "composed_key", "message_uuid", "source_ref", "import_id", "title", "language", "filename", "media", "map", "attribution", "reply", "reply_kind"]);

/** Pieces whose words are sent to an AI or read by a person, where `{name}` is something to fill in. In code it is code. */
const ASKS = new Set(["prompt", "system_prompt", "agent_config", "team", "manual_step", "eval_run"]);

/** Whether `{name}` in this piece is a variable: by its type, or because the piece lists it. */
const asksFor = (piece: { type: string; payload?: Payload }) => {
  if (ASKS.has(piece.type)) return () => true;
  const listed = new Set((Array.isArray(piece.payload?.variables) ? piece.payload.variables : []).flatMap((one) => (isRecord(one) && typeof one.name === "string" ? [one.name] : [])));
  return (name: string) => listed.has(name);
};

/** A piece's own words: a prompt's text, an agent's instructions, a file's code. */
export function wordsOf(piece: { payload?: Payload }): { field: string; text: string } | null {
  for (const field of WORDS) {
    const text = str(piece.payload?.[field]);
    if (text.trim()) return { field, text };
  }
  return null;
}

export type StepIs = "prompt" | "by_hand" | "check" | "piece";

/** How a step is done: sent to an AI, done by hand, checked, or a piece put in place as it is. */
export function stepIs(step: { type: string }): StepIs {
  if (step.type === "prompt" || step.type === "system_prompt") return "prompt";
  if (step.type === "manual_step") return "by_hand";
  return step.type === CHECK_STEP ? "check" : "piece";
}

export interface CheckWords {
  /** What to check. */
  tested: string | null;
  /** What makes it right. */
  passing: string | null;
  /** What the builder saw. */
  saw: string[];
  /** What to do when it isn't. */
  onFail: string | null;
}

/** What a Check says: what to look at, and what the builder saw. */
export function checkWords(payload: Payload | undefined): CheckWords {
  const p = payload ?? {};
  const cases = (Array.isArray(p.cases) ? p.cases : []).flatMap((one) =>
    typeof one === "string" ? [one] : isRecord(one) ? [[str(one.input), [str(one.expected) && `expected ${str(one.expected)}`, str(one.actual) && `got ${str(one.actual)}`].filter(Boolean).join(", ")].filter(Boolean).join(": ")] : []);
  const evidence = typeof p.evidence === "string" ? p.evidence : isRecord(p.evidence) ? str(p.evidence.text) || str(p.evidence.note) : "";
  return {
    tested: str(p.tested).trim() || null,
    passing: str(p.passing).trim() || null,
    saw: [...cases, evidence].map((line) => line.trim()).filter(Boolean),
    onFail: str(p.on_fail).trim() || str(p.onFail).trim() || null,
  };
}

const HUMAN: Readonly<Record<string, string>> = {
  tested: "What to check", passing: "It is right when", on_fail: "If it isn't", onFail: "If it isn't", evidence: "What the builder saw", cases: "What the builder saw, case by case",
  modelRun: "Model settings", lowConfidence: "When it isn't sure", system_prompt: "Instructions", did: "What it does here",
};
const label = (key: string): string => HUMAN[key] ?? key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

/** Fields worded as they are, each once: lists as lists, long text between fences. */
function fieldLines(piece: { payload?: Payload }, values: Readonly<Record<string, string>>, skip: string | null): string[] {
  const lines: string[] = [];
  for (const [key, value] of Object.entries(piece.payload ?? {})) {
    if (key === skip || KEPT_BACK.has(key) || value === null || value === "" || value === false) continue;
    if (typeof value === "string") {
      const text = fillVariables(value, values);
      if (text.includes("\n") || text.length > 240) lines.push(`${label(key)}:`, fenced(text));
      else lines.push(`- ${label(key)}: ${text}`);
    } else if (Array.isArray(value)) {
      if (value.length === 0) continue;
      lines.push(`- ${label(key)}:`, ...value.map((one) => `  - ${typeof one === "string" ? fillVariables(one, values) : JSON.stringify(one)}`));
    } else if (typeof value === "object") {
      if (Object.keys(value).length > 0) lines.push(`- ${label(key)}:`, fenced(JSON.stringify(value, null, 2), "json"));
    } else lines.push(`- ${label(key)}: ${value === true ? "yes" : String(value)}`);
  }
  return lines;
}

const TYPE_WORDS: Readonly<Record<string, string>> = {
  prompt: "Prompt", system_prompt: "Instructions", manual_step: "By hand", eval_run: "Check", agent_config: "Agent", integration: "Tool", dataset: "Dataset", code: "Code", document: "File", file: "File", media: "Picture or video", decision: "Decision", skill: "Skill",
};
export const typeWords = (type: string): string => TYPE_WORDS[type] ?? type.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** The builder's file, when a piece is one whose bytes can't be text. */
export const isFileOnly = (piece: { type: string; payload?: Payload }): boolean =>
  piece.payload !== undefined && !wordsOf(piece) && (["document", "file", "media", "image", "video"].includes(piece.type) || Boolean(piece.payload.media_id));

/** One piece, whole, as an AI is given it. `at` is its address on the site. */
export function pieceText(piece: { type: string; title?: string | null; note?: string | null; gap?: boolean; payload?: Payload }, given: Readonly<Record<string, string>>, at?: string): string {
  const asks = asksFor(piece);
  const values = Object.fromEntries(Object.entries(given).filter(([name]) => asks(name)));
  const words = wordsOf(piece);
  const filename = str(piece.payload?.filename);
  const lines: string[] = [];
  if (words) lines.push(fenced(fillVariables(words.text, values), str(piece.payload?.language).replace(/[^\w+#-]/g, "")));
  lines.push(...fieldLines(piece, values, words?.field ?? null));
  if (filename && filename !== piece.title) lines.unshift(`File name: ${nameLine(filename)}`);
  if (piece.note?.trim()) lines.push(`Builder's note: ${piece.note.trim()}`);
  if (piece.gap) lines.push("The builder marked this as missing. Say so, and don't fill it in with a guess.");
  if (isFileOnly(piece)) lines.push(at ? `This is a file, so it isn't in this text. Get it at ${at}.` : "This is a file, so it isn't in this text. It is on the build's page.");
  return lines.join("\n");
}

export interface StepToText {
  /** Its place in what is being made, from 1. */
  at: number;
  title: string | null;
  step: CopiedPiece & { pieces?: StepPiece[] };
}

const IS_WORDS: Readonly<Record<StepPiece["is"], string>> = { inside: "Goes with it", used: "It uses", made: "The builder got", result: "The build's result" };

export const STEP_TEXT = {
  send: "Send this prompt, as written:",
  byHand: "Do this by hand:",
  check: "Check this, then say what you got:",
  piece: "Put this in place as it is:",
  earlier: (from: number) => `This is from step ${from}.`,
} as const;

/**
 * A step whole: what it is, its words exactly, then every piece it uses. `linkOf` gives a piece's address on the site.
 * Nothing in it is an instruction to us: a caller that hands it to an AI says whose words they are.
 */
export function stepText({ at, title, step }: StepToText, values: Readonly<Record<string, string>>, linkOf?: (piece: { id: string }) => string): string {
  const is = stepIs(step);
  const lines = [`## Step ${at}: ${nameLine(title ?? step.title) || typeWords(step.type)}`, "", is === "prompt" ? STEP_TEXT.send : is === "by_hand" ? STEP_TEXT.byHand : is === "check" ? STEP_TEXT.check : STEP_TEXT.piece, "", pieceText(step, values, linkOf?.(step))];
  for (const piece of step.pieces ?? []) {
    lines.push("", `### ${IS_WORDS[piece.is]}: ${nameLine(piece.title) || typeWords(piece.type)} (${typeWords(piece.type)})`, "");
    lines.push(piece.payload === undefined && piece.from ? STEP_TEXT.earlier(piece.from) : pieceText(piece, values, linkOf?.(piece)));
  }
  return lines.join("\n").replace(/\n+$/, "");
}

/**
 * A step as it is pasted into an AI on its own: its words with nothing round them, then what goes with it. What an earlier step made
 * is already in front of that AI, so it is only named; what came back from the step is the builder's, and isn't sent.
 */
export function pasteText(step: CopiedPiece & { pieces?: StepPiece[] }, values: Readonly<Record<string, string>>, linkOf?: (piece: { id: string }) => string): string {
  const words = wordsOf(step);
  const own = stepIs(step) === "prompt" && words ? fillVariables(words.text, values) : [nameLine(step.title), pieceText(step, values, linkOf?.(step))].filter(Boolean).join("\n\n");
  const withIt = (step.pieces ?? []).flatMap((piece) => {
    if (piece.is !== "inside" && piece.is !== "used") return [];
    const name = `${nameLine(piece.title) || typeWords(piece.type)} (${typeWords(piece.type)})`;
    return [piece.payload === undefined ? `${name}: use the one from step ${piece.from}.` : `${name}:\n\n${pieceText(piece, values, linkOf?.(piece))}`];
  });
  return [own, ...withIt].join("\n\n");
}

/** Everything a step's own words and its pieces' ask for, each once. */
export function stepVariables(step: CopiedPiece & { pieces?: StepPiece[] }): string[] {
  const seen = new Set<string>();
  for (const piece of [step, ...(step.pieces ?? [])]) {
    const asks = asksFor(piece);
    const strings = (value: unknown): string[] => (typeof value === "string" ? [value] : Array.isArray(value) ? value.flatMap(strings) : []);
    for (const [key, value] of Object.entries(piece.payload ?? {})) if (!KEPT_BACK.has(key)) for (const text of strings(value)) for (const name of variablesIn(text)) if (asks(name)) seen.add(name);
  }
  return [...seen];
}

/** Which session of a frame ran beside which. */
export const ranBeside = (frame: MakingFrame, session: string | null): readonly string[] => (session ? (frame.beside?.[session] ?? []) : []);
