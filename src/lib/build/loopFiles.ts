/* LP-06 Part 3: a loop's four lines, read from the file that defines it or from the builder's own words. PURE. Everything here is text:
   nothing in the file is run, followed or looked up, and a file that is not one of the shapes below fills nothing.

   Read: the hooks of a settings file (Claude Code's `hooks`, and any other list of events and what each one starts), a GitHub workflow's
   `on:` and its schedule, and a shell loop. A line the file does not say stays empty for the builder. The words are clauses, as a link
   stores them ("Claude Code stops", "the review agent starts"), so they stand after "When" and inside a sentence. */

import { RULE_LINES, type LinkRule } from "./buildLinks";
import type { RunLimit } from "./runLimit";

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);
const said = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/** How many things one event can start and still be said on a line. */
const STARTS_MAX = 3;
/** A command is named by its first line, cut here. */
const COMMAND_MAX = 80;

const list = (words: readonly string[], last = "and"): string => (words.length > 1 ? `${words.slice(0, -1).join(", ")} ${last} ${words[words.length - 1]}` : (words[0] ?? ""));
const command = (value: string): string => {
  const first = value.split(/\r?\n/)[0].trim();
  return first.length > COMMAND_MAX ? `${first.slice(0, COMMAND_MAX).trim()}…` : first;
};

/* ── a settings file's hooks ── */

/** What an event says as a clause. Any other event is named as it is written. */
const EVENTS: Record<string, (harness: string) => string> = {
  SessionStart: () => "a session starts",
  SessionEnd: () => "a session ends",
  UserPromptSubmit: () => "a prompt is sent",
  PreToolUse: () => "a tool is about to be called",
  PostToolUse: () => "a tool has been called",
  Stop: (harness) => `${harness} stops`,
  SubagentStop: () => "a subagent stops",
  PreCompact: () => "the chat is about to be summarised",
};
/** LP-07: when a hook starts, as a clause: "Claude Code stops". Null for an event with no words of its own. */
export const hookClause = (event: string, harness: string): string | null => EVENTS[event]?.(harness) ?? null;
const HARNESS_FOLDERS: readonly [RegExp, string][] = [[/(^|\/)\.claude\//, "Claude Code"], [/(^|\/)\.cursor\//, "Cursor"], [/(^|\/)\.codex\//, "Codex"]];

function hooksRule(name: string, root: Raw): LinkRule | null {
  if (!isRecord(root.hooks)) return null;
  const harness = HARNESS_FOLDERS.find(([folder]) => folder.test(name))?.[1] ?? "the harness";
  for (const [event, entries] of Object.entries(root.hooks)) {
    if (!Array.isArray(entries)) continue;
    for (const entry of entries.filter(isRecord)) {
      const starts = (Array.isArray(entry.hooks) ? entry.hooks : [entry]).filter(isRecord).flatMap((hook): string[] => {
        const agent = said(hook.agent);
        const line = said(hook.command);
        if (agent) return [`the ${agent} agent starts`];
        if (line) return [`the command ${command(line)} starts`];
        return said(hook.prompt) ? ["a model reads a prompt"] : [];
      });
      if (starts.length === 0) continue;
      const matcher = said(entry.matcher);
      return { when: `${EVENTS[event]?.(harness) ?? `the ${event} hook starts`}${matcher && matcher !== "*" ? ` (${matcher})` : ""}`, then: list(starts.slice(0, STARTS_MAX)) };
    }
  }
  return null;
}

/* ── a GitHub workflow ── */

const WORKFLOW_EVENTS: Record<string, string> = {
  push: "something is pushed",
  pull_request: "a pull request changes",
  issues: "an issue changes",
  issue_comment: "someone comments",
  workflow_dispatch: "someone starts it by hand",
  workflow_run: "another workflow finishes",
};

function workflowRule(name: string, text: string): LinkRule | null {
  const lines = text.split(/\r?\n/).map((line) => line.replace(/\s+#.*$/, ""));
  const at = lines.findIndex((line) => /^["']?on["']?\s*:/.test(line));
  if (at < 0 || !lines.some((line) => /^jobs\s*:/.test(line))) return null;
  const inline = lines[at].replace(/^["']?on["']?\s*:/, "");
  const rest = lines.slice(at + 1);
  const end = rest.findIndex((line) => /^\S/.test(line));
  const block = rest.slice(0, end < 0 ? rest.length : end);
  const indent = block.find((line) => line.trim())?.match(/^\s*/)?.[0].length ?? 0;
  const events = [...inline.split(/[[\],\s]+/), ...block.flatMap((line) => (line.match(/^\s*/)?.[0].length === indent ? [line.trim().replace(/^-\s*/, "").replace(/:.*$/, "")] : []))].filter(Boolean);
  const crons = block.flatMap((line) => /cron\s*:\s*["']?([^"']+?)["']?\s*$/.exec(line)?.[1] ?? []);
  const when = events.flatMap((event) => (event === "schedule" ? crons.map((cron) => `the schedule reaches ${cron}`) : WORKFLOW_EVENTS[event] ?? []));
  if (when.length === 0) return null;
  const called = lines.flatMap((line) => /^name\s*:\s*["']?(.+?)["']?\s*$/.exec(line)?.[1] ?? [])[0];
  return { when: list([...new Set(when)], "or"), then: `the workflow ${called ?? name.split("/").pop() ?? name} starts` };
}

/* ── a shell loop ── */

function shellRule(text: string): LinkRule | null {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));
  const at = lines.findIndex((line) => /^(while|until|for)\b/.test(line));
  if (at < 0) return null;
  const head = lines[at].replace(/;?\s*do\b.*$/, "").trim();
  const body = [lines[at].split(/\bdo\b/).slice(1).join("do"), ...lines.slice(at + 1)].map((line) => line.replace(/;?\s*done\b.*$/, "").trim());
  const end = lines.slice(at + 1).findIndex((line) => /^done\b/.test(line));
  const first = (end < 0 ? body : body.slice(0, end + 1)).find((line) => line && line !== "do" && !/^(echo|sleep|set|if|then|else|fi)\b/.test(line));
  const then = first ? `the command ${command(first.replace(/;+$/, ""))} starts` : undefined;
  const times = /^for\b.*(?:\{1\.\.(\d+)\}|\bseq\s+(?:1\s+)?(\d+)\b)/.exec(head);
  const counted = /^for\s*\(\(\s*\w+\s*=\s*0\s*;\s*\w+\s*<\s*(\d+)/.exec(head) ?? /^for\s*\(\(\s*\w+\s*=\s*1\s*;\s*\w+\s*<=\s*(\d+)/.exec(head);
  const many = times?.[1] ?? times?.[2] ?? counted?.[1];
  if (many) return { ...(then ? { then } : null), stop: `after ${many} times` };
  const test = head.replace(/^(while|until|for)\s*/, "");
  if (head.startsWith("until")) return { ...(then ? { then } : null), ...(test ? { stop: `when ${command(test)} succeeds` } : null) };
  // `while true` says that it goes round again, and nothing of when it stops.
  if (head.startsWith("while") && !/^(true|:|\[\s*1\s*\]|\(\(\s*1\s*\)\))$/.test(test)) return { ...(then ? { then } : null), continue: /^!\s*/.test(test) ? `${command(test.replace(/^!\s*/, ""))} fails` : `${command(test)} succeeds` };
  return then && head.startsWith("while") ? { then } : null;
}

/** The lines a file gives of the loop it defines; empty for a file that is none of the shapes read here. */
export function ruleOfFile(name: string, text: string): LinkRule {
  if (/^\s*\{/.test(text)) {
    try {
      const root: unknown = JSON.parse(text);
      return (isRecord(root) && hooksRule(name, root)) || {};
    } catch {
      return {};
    }
  }
  if (/\.ya?ml$/i.test(name)) return workflowRule(name, text) ?? {};
  return /\.(sh|bash|zsh)$/i.test(name) || /^#!.*\b(ba|z)?sh\b/.test(text) ? (shellRule(text) ?? {}) : {};
}

/* ── the builder's own words ── */

/**
 * "When a review comes back, I fix it. Repeat until there are no changes." as the four lines. A sentence goes where its first word puts it,
 * and one that says none of them is what happened. Every word typed is kept.
 */
export function ruleOfWords(text: string): LinkRule {
  const out: Record<string, string[]> = { when: [], then: [], continue: [], stop: [] };
  for (const sentence of text.split(/\n+|(?<=[.!?])\s+/).map((one) => one.trim().replace(/[.;]+$/, "")).filter(Boolean)) {
    const until = /^(.*?)\s*\b((?:until|up to|at most|no more than|stops?(?: after| when)?)\b.*)$/i.exec(sentence);
    const start = (until ? until[1] : sentence).trim().replace(/,$/, "");
    if (until) out.stop.push(until[2].replace(/^stops?\s+(?=after|when)/i, ""));
    if (!start || /^(it|this|they|that)?\s*(repeats?|goes round|loops?)?$/i.test(start)) continue;
    const opening = /^(?:when(?:ever)?|each time|every time|after|once)\s+([^,]+)(?:,\s*(.+))?$/i.exec(start);
    if (opening) {
      out.when.push(/^(when|whenever|each time|every time)\b/i.test(start) ? opening[1] : start.split(",")[0]);
      if (opening[2]) out.then.push(opening[2]);
    } else out[/^(while|as long as|again)\b/i.test(start) ? "continue" : "then"].push(start);
  }
  return Object.fromEntries(RULE_LINES.flatMap((key) => (out[key].length > 0 ? [[key, out[key].join(". ")]] : [])));
}

/* ── the words of a field, as a link keeps them ── */

/** First words that only had a capital because they came first. A name keeps its own. */
const STARTERS = /^(A|An|The|After|When|While|If|Until|Once|At|By|On|In|It|Its|My|Our|Their|They|We|You|Each|Every|Any|All|No|Nothing|Something|Someone|There|This|That|As|Up|Before)\b/;

/** What was typed as the clause a link keeps: "When the review asks for changes." is "the review asks for changes". */
export function clauseOf(key: keyof LinkRule, typed: string): string {
  const line = typed.replace(/\s+/g, " ").trim().replace(/[.;,]+$/, "");
  const clause = key === "when" || key === "continue" ? line.replace(/^when(ever)?\s+/i, "") : line;
  return STARTERS.test(clause) ? clause.charAt(0).toLowerCase() + clause.slice(1) : clause;
}

/** The limit a Stop line says in plain figures: "after 3 reviews". Null for one that gives none. */
export function limitOfStop(stop: string | undefined): RunLimit | null {
  const found = /\b(?:after|at most|up to|no more than)\s+(\d{1,6})\s+(reviews?|review cycles?|times?|turns?|minutes?)\b/i.exec(stop ?? "");
  const n = found ? Number(found[1]) : 0;
  if (!found || n < 1) return null;
  // A turn of the loop is one go round it, which the kinds call "times"; their "model turns" are inside one.
  return { n, of: /^review/i.test(found[2]) ? "cycles" : /^minute/i.test(found[2]) ? "minutes" : "times" };
}
