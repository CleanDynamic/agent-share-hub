// =============================================================================
// buildgallery — mcp: preparing a suggested edit of one step (RE-16)
// =============================================================================
// The words and the small pieces behind openbuilds_prepare_suggestion. The tool
// is registered in index.ts.
//
// PREPARE, NEVER SEND. public.prepare_suggestion (20270121120000_re16_suggestions.sql)
// keeps one private suggestion and returns what the step was and what it would
// say. The person reads it on the site and sends it there, as the comment
// Suggest an edit makes. The database refuses a connector token every way of
// sending one.
//
// WHAT DIFFERS IS WORKED OUT HERE, from the step as the database has it. What
// the AI says is different is kept as its word and never said back as fact.
//
// UNTIL THE MIGRATION IS APPLIED nothing is kept: the answer is the words to
// paste into Suggest an edit.
// =============================================================================

import { errDailyProposals, errOpenProposals } from "./proposals.ts";
import { oneLine } from "./published.ts";
import { numbersIn, OUTCOME_WORDS, versionLink } from "./making.ts";
import { errSwitchOff } from "./switches.ts";
import { withoutValues } from "../_shared/making/text.ts";
import { CHECK_STEP, type MakingState, type MakingStep } from "../_shared/making/types.ts";
import { markChanges, type MarkedWord } from "../_shared/steps/marks.ts";
import { SITE_NAME } from "../_shared/site.ts";

/** The reason's limit: the comment under a suggestion. Mirrors post_proposals_suggestion. */
export const MAX_WHY_CHARS = 400;
export const MAX_WHAT_CHARS = 200;
/** The longest step's words that can be suggested: a change's own limit in a making. */
export const MAX_SUGGESTED_CHARS = 40_000;

export const PREPARE_SUGGESTION_DESCRIPTION =
  `Prepares a suggested edit of one step of someone else's posted build on ${SITE_NAME}, for the person to read and send. Use it only when the person says to tell the builder ` +
  "about a better step, or agrees when you offer. Pass the step's address with the step's new words whole, or making_id and making_step for a step they made: then what they changed and what the " +
  "Check showed are filled in. One step and one change at a time: more than one is a version of their own, posted from what they made. Offer it at most once for a step, and never go through a build " +
  "making them. It works out what differs itself, says when the builder has changed the step since, and lists what the step has been suggested already: show the person those first. It never sends: " +
  "nothing is public and the builder isn't told until the person sends it. Ten are prepared a day at most, with help posts and replies, and each waits 7 days. Needs Prepare posts and replies to be on " +
  "for this tool. To answer a thread, use openbuilds_prepare_reply instead; see outputSchema.";

export const ERR_ONE_STEP =
  "Pass one step: its address (…/b2/<build>#node-<id>), or making_id with making_step. A suggestion is for one step. More than one is a version of their own: when what they are making is done, offer " +
  "to prepare that to post. Nothing was prepared.";
export const ERR_SUGGEST_WHAT = "Pass text with the step's new words, whole, or a model or tool. That step has no words of the person's recorded to take them from. Nothing was prepared.";
export const ERR_SUGGEST_WHY = `Say why, in at most ${MAX_WHY_CHARS} characters: what it caught, or what it made better. Nothing was prepared.`;
export const ERR_STEP_NOT_POSTED = `That step isn't on a posted build any more, so there is nowhere to suggest it. Nothing was prepared.`;
export const ERR_OWN_BUILD = "That build is the person's own. They change the step themselves, in its composer. Nothing was prepared.";
export const ERR_NO_DIFFERENCE = "The step says that already: nothing differs from the builder's words. Nothing was prepared.";
export const errSuggestedAlready = (link: string) => `That edit has been suggested on this step already, word for word, so it wasn't prepared again. Tell the person: they can read it at ${link}`;
export const errSuggestionsClosed = (from: string | undefined) =>
  `${from === "following" ? "This builder takes suggestions only from people they follow" : "This builder has paused suggestions on this build"}. Nothing was prepared. The person can still leave a comment themselves.`;
export const ERR_SUGGESTION_BAD = `That suggestion could not be read: the step's words are at most ${MAX_SUGGESTED_CHARS.toLocaleString("en-GB")} characters, and why at most ${MAX_WHY_CHARS}. Nothing was prepared.`;

/** A refusal of prepare_suggestion's, in words. Null when it isn't one of its own. */
export function suggestionRefusal(error: unknown, link: string, revoked: string): string | null {
  const { code, details } = (error ?? {}) as { code?: string; details?: unknown };
  const said = numbersIn(details) as { limit?: number; from?: string; scope?: string };
  switch (code) {
    case "BGBLK": return revoked;
    case "BGSWT": return errSwitchOff(said.scope === "drafts:write" ? "drafts:write" : "proposals:write");
    case "BGSCP": return errSwitchOff("sources:read");
    case "BGNOF": return ERR_STEP_NOT_POSTED;
    case "BGOWN": return ERR_OWN_BUILD;
    case "BGSAM": return ERR_NO_DIFFERENCE;
    case "BGDUP": return errSuggestedAlready(link);
    case "BGPAU": return errSuggestionsClosed(said.from);
    case "BGDAY": return errDailyProposals(said.limit);
    case "BGOPN": return errOpenProposals(said.limit);
    case "BGARG": return ERR_SUGGESTION_BAD;
    default: return null;
  }
}

// -----------------------------------------------------------------------------
// From a making
// -----------------------------------------------------------------------------

const sentence = (text: string): string => (/[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);
const cut = (text: string, max: number): string => (text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`);

/** The first Check after a step, in the same session's order, that something was recorded for. */
const checkAfter = (state: MakingState, at: number): MakingStep | null => {
  for (const step of state.steps.slice(at)) if (step.type === CHECK_STEP) return step.outcome ? step : null;
  return null;
};

/** What was recorded of a step they made: the words sent in place of the builder's, what differs and why. Their own values are variables again. */
export function fromMaking(state: MakingState, at: number): { text: string | null; what: string | null; why: string | null; others: number } | null {
  const step = state.steps[at - 1];
  if (!step) return null;
  const values = Object.entries(state.variables).map(([name, value]) => ({ name, value: value.trim() }));
  const clear = (text: string) => withoutValues(text, values);
  const changed = step.changes.filter((change) => (change.kind ?? "changed") === "changed");
  const last = [...changed].reverse().find((change) => change.text?.trim()) ?? changed.at(-1) ?? null;
  const check = checkAfter(state, at);
  const saw = check?.got && check.outcome !== "skipped" && check.outcome !== "not_looked_at" ? `At the Check, ${OUTCOME_WORDS[check.outcome!]}: ${sentence(check.got)}` : null;
  const why = [last?.why ? sentence(last.why) : null, saw].filter(Boolean).join(" ");
  return {
    text: last?.text ? clear(last.text) : null,
    what: last ? cut(clear(last.what), MAX_WHAT_CHARS) : null,
    why: why ? cut(clear(why), MAX_WHY_CHARS) : null,
    others: state.steps.filter((one) => one.at !== at && one.changes.length > 0).length,
  };
}

export const othersLine = (others: number, state: MakingState, making: string): string =>
  `They changed ${others} other step${others === 1 ? "" : "s"} too. Don't suggest those one by one: together they are a version of their own` +
  `${state.state === "finished" && state.slug ? `, which they can post from ${versionLink(state.slug, making)}. Offer that instead if they'd rather.` : ", which they can post when it is done."}`;

// -----------------------------------------------------------------------------
// What differs
// -----------------------------------------------------------------------------

export interface SuggestedPiece {
  type?: string;
  title?: string | null;
  payload: { text?: string; model?: string | null; tool?: string | null };
}

const AROUND = 60;
const RUN_MAX = 1_500;

/** The words that differ, each between a few that don't: `[-out-]` and `{+in+}`. */
export function differenceText(was: string, now: string): string {
  const words = markChanges(was, now);
  const around = (word: MarkedWord, i: number) => {
    if (word.text.length <= AROUND * 2 + 5) return word.text;
    return `${i === 0 ? "" : word.text.slice(0, AROUND)} … ${i === words.length - 1 ? "" : word.text.slice(-AROUND)}`;
  };
  const run = (text: string) => (text.length <= RUN_MAX ? text : `${text.slice(0, RUN_MAX)}… (${text.length.toLocaleString("en-GB")} characters)`);
  return words.map((word, i) => (word.mark === "same" ? around(word, i) : word.mark === "removed" ? `[-${run(word.text)}-]` : `{+${run(word.text)}+}`)).join("").trim();
}

/** Everything that differs between two of a step: its words, its model and its tool. */
export function differs(was: SuggestedPiece, now: SuggestedPiece): string[] {
  const lines: string[] = [];
  if ((was.payload.text ?? "") !== (now.payload.text ?? "")) lines.push(differenceText(was.payload.text ?? "", now.payload.text ?? ""));
  for (const field of ["model", "tool"] as const) {
    const [a, b] = [was.payload[field] ?? "", now.payload[field] ?? ""];
    if (a !== b) lines.push(`${field === "model" ? "Model" : "Tool"}: ${oneLine(a) || "not said"} → ${oneLine(b) || "not said"}`);
  }
  return lines;
}

export const changedLately = (was: SuggestedPiece, now: SuggestedPiece): boolean => differs(was, now).length > 0;

export const SUGGESTION_NOTE =
  "Nothing was sent, and the builder isn't told. Give the person the review link: they read both versions, may change the reason, and send it themselves. Show them what differs as it is above, not in your own words.";
export const REPLACES_MOST = "This replaces most of the prompt. Say so, and ask the person to read both.";

/** Without the migration: the words, and where they go. */
export const pasteInstead = (link: string): string =>
  `Suggestions can't be prepared on ${SITE_NAME} yet, so nothing was kept. The person can send it themselves: open ${link}, choose Suggest an edit on the step, replace its words with these, and paste the reason under it.`;
