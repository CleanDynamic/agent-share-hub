/* RE-13: Make this with my AI: the choices and what each hands over. Pure.
   (`design/reference/your-ai/pictures/06-make-this-with-my-ai.jpg`)

   A request is one sentence and the build's address, never the build's text: a chat's link is cut at about 10,000 characters. It says
   nothing about the person, whose own AI reads the page it names. */
import { buildPath, pieceAddress } from "@/lib/build/addresses";
import { SITE_URL } from "@/lib/site";
import { toolFor } from "@/lib/tools/registry";
import type { WorkSize } from "@/lib/openbuilds/types";

export const MAKE_COPY = {
  button: "Make this with my AI",
  /** The same choices on a piece. */
  use: "Use with my AI",
  carryOn: "Carry on",
  onStep: (at: number) => `You're on step ${at}`,
  connected: "Connected",
  opensChat: "Opens a new chat",
  follow: "Follow on this page",
  noConnector: "No connector",
  copy: "Copy",
  anyOther: "For any other AI",
  linePasted: (tool: string) => `Copied. Paste it in ${tool}, in the folder you want it made in.`,
  requestCopied: (tool: string) => `Copied. Paste it in ${tool}.`,
  textCopied: "Copied. Paste it in your AI.",
  partCopied: (n: number, of: number) => `Copied part ${n} of ${of}. Paste it in your AI${n < of ? ", then copy the next." : "."}`,
  copyPart: (n: number) => `Copy part ${n}`,
  copyFailed: "Couldn't copy that. Try again.",
  alsoNeeds: (names: string) => `Also needs: ${names}`,
  fromStep: (name: string, step: number) => `${name}, from step ${step}`,
  onStepIn: (at: number, name: string) => `You're on step ${at}, making ${name}`,
  nothingToInstall: (accounts: string) => `You need ${accounts}. Nothing to install.`,
  moved: "What you were making in this browser is in Library now.",
  fifty: "You're making fifty builds. Put one away in Library first.",
  couldntStart: "Couldn't start that. Try again.",
  couldntOpen: "Couldn't open what you're making. Try again.",
  couldntSave: "Couldn't save that. Try again.",
} as const;

/** What to make: a build, or a piece of one, at the step they are on when they are carrying on. */
export interface MakeWhat {
  slug: string;
  size: WorkSize;
  /** The step's id, or the session's or part's key. Absent for a build. */
  key?: string;
  /** Carrying on: the step they are on, and its id for the address. */
  carryOn?: { at: number; stepId?: string };
}

/** The address handed over. Always this site's own, whatever address the page was opened at. */
export function makeAddress({ slug, size, key }: MakeWhat): string {
  return `${SITE_URL}${size === "build" || !key ? buildPath(slug) : pieceAddress(slug, { kind: size === "step" ? "node" : size, id: key })}`;
}

/** One sentence, the address, and one more. */
export function makeRequest(what: MakeWhat): string {
  const at = makeAddress(what);
  if (what.carryOn) return `Carry on making this ${what.size} with me, from step ${what.carryOn.at}: ${at}`;
  return `Make this ${what.size} with me: ${at}\nAsk what I want changed before you start.`;
}

/** What to paste in a coding tool. Only Claude Code has the plugin's command; the skill is asked for by name everywhere else. */
export const makeLine = (toolId: string, what: MakeWhat): string =>
  toolId === "claude-code" ? `/openbuilds use ${makeAddress(what)}` : `Use the openbuilds skill. ${makeRequest(what).replace(/\n/g, " ")}`;

/** The chats that take a request in a link. ChatGPT's `prompt` only fills the box (`hubModel.askLinks`). */
const CHAT_LINK: Readonly<Record<string, (q: string) => string>> = {
  claude: (q) => `https://claude.ai/new?q=${q}`,
  chatgpt: (q) => `https://chatgpt.com/?prompt=${q}`,
};

export type MakeChoice =
  | { id: string; label: string; beside: string; does: "open"; href: string }
  | { id: string; label: string; beside: string; does: "copyLine"; text: string; done: string }
  | { id: "follow" | "copy"; label: string; beside: string; does: "follow" | "copyAll" };

/** Their connected tools first, then the two chats that open from a link, the page itself, and Copy. Each tool once. */
export function makeChoices(what: MakeWhat, connected: readonly string[]): MakeChoice[] {
  const out: MakeChoice[] = [];
  const link = (id: string, label: string, beside: string): MakeChoice => ({ id, label, beside, does: "open", href: CHAT_LINK[id](encodeURIComponent(makeRequest(what))) });
  const seen = new Set<string>();
  for (const name of connected) {
    const tool = toolFor(name);
    const id = tool?.id ?? name;
    if (seen.has(id)) continue;
    seen.add(id);
    const label = tool?.name ?? name;
    if (CHAT_LINK[id]) out.push(link(id, label, MAKE_COPY.connected));
    else if (tool?.group === "coding") out.push({ id, label, beside: MAKE_COPY.connected, does: "copyLine", text: makeLine(id, what), done: MAKE_COPY.linePasted(label) });
    else out.push({ id, label, beside: MAKE_COPY.connected, does: "copyLine", text: makeRequest(what), done: MAKE_COPY.requestCopied(label) });
  }
  for (const id of Object.keys(CHAT_LINK)) if (!seen.has(id)) out.push(link(id, toolFor(id)?.name ?? id, MAKE_COPY.opensChat));
  out.push({ id: "follow", label: MAKE_COPY.follow, beside: MAKE_COPY.noConnector, does: "follow" });
  out.push({ id: "copy", label: MAKE_COPY.copy, beside: MAKE_COPY.anyOther, does: "copyAll" });
  return out;
}

/** The build's page, opened at the step they are on. */
export const followAddress = (slug: string, making: string): string => `${buildPath(slug)}?follow=${encodeURIComponent(making)}`;
