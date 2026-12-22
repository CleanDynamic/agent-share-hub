// What the parser found, and what the creator does about it.
//
// The parser guesses. It has to — a model name assembled from scattered
// mentions, a result read off the position of a turn, a title taken from an
// opening line. The rule this component exists to enforce is that it never
// guesses silently: every inferred item carries a visible marker and the
// parser's own reason, so a creator can disagree with a specific claim rather
// than distrusting the whole proposal.
//
// Everything defaults to keep. The creator has already done this work
// elsewhere; making them opt each piece back in would be asking them to do it
// twice.
//
// The events are collapsed to a count. A twenty-exchange transcript is forty
// rows of chat that the creator has already read once, and rendering it in
// full turns a review into a scroll.
//
// EXTENDED, NOT FORKED (NS-P34). A Build File dropped on /import or
// /compose/new is reviewed here too, because a creator confirming imported
// material should not have to learn a second surface to do it on. Four optional
// props carry what a Build File has and a transcript does not — the line naming
// the tool that wrote it, the note about where kept nodes land, the scan for
// keys that travelled in the file, and test ids for the import flow. All four
// are absent on the transcript path, which renders exactly as it did.

import { useMemo, useState } from "react";
import { BigButton } from "@/components/phone/BigButton";
import { PHONE_MARGIN } from "@/components/shell/chromeSize";
import { useIsPhone } from "@/components/shell/useMinWidth";
import type { CSSProperties } from "react";
import type {
  IntakeSelectionState,
  ProposedEvent,
  ProposedField,
  ProposedNode,
  TranscriptProposal,
} from "@/lib/build/intake";
import type { SecretWarning } from "@/lib/build/buildfile";
/* BG-P24 — the colour aliases and the two page-level type roles are gone from
   this file. What is left are `bodyText` and `labelText`, which carry this
   route's 13px density rather than a colour: moving those is a reflow of the
   review rather than a repaint of it, and it is not this prompt's to make. */
import { bodyText, labelText } from "@/components/build/tokens";
import { CategoryChip } from "@/components/brand/CategoryChip";
import { Button } from "@/components/ui/button";

import { r } from "@/lib/theme/radius";
import { t, tokenAlpha } from "@/lib/theme/tokens";
import {
  data as dataText,
  eyebrow as eyebrowText,
  measure,
  sectionHead as sectionHeadText,
} from "@/lib/theme/type";
import { workspaceCard } from "@/components/shell/WorkspaceBar";
import { feedback } from "@/lib/theme/motion";
import { PieceView } from "@/components/build/PieceView";
import { looseFilesOf, PREVIEW_SESSION, proposalPreview, type LooseChoice, type LooseChoices } from "@/lib/build/proposalGroups";
import { readerViewOf } from "@/pages/site/build/readerView";
import { COLLAPSE_OVER } from "@/lib/build/buildSessions";
import { allAnswered, creditSentence, REUSE_COPY, reuseKey, type ReuseAnswer, type ReuseCredit } from "@/lib/build/reuseCredit";
import { proposalPlacesFiles } from "@/lib/build/importItems";
import { UnplacedFiles } from "@/pages/site/compose/UnplacedFiles";

const NO_CHOICES: LooseChoices = new Map();

/** Long enough to recognise the item, short enough to stay on one line. */
const SUMMARY_LIMIT = 96;

/**
 * The types NS-P13 emits, for the label and colour on a pill.
 *
 * A local map rather than the node_types registry: the review is the one
 * screen that must render before anything else loads, and a round trip to the
 * registry to label three known keys would be a gate for no gain. An unknown
 * key falls back to its own name, so a parser that learns a fourth type still
 * renders.
 */
const PARSER_TYPES: Record<string, { label: string; category: string }> = {
  code: { label: "Code", category: "artefact" },
  model_params: { label: "Model settings", category: "configuration" },
  agent_config: { label: "Subagent", category: "configuration" },
  integration: { label: "Tool", category: "integration" },
  document: { label: "File", category: "reference" },
  result: { label: "Result", category: "evidence" },
};

/** What each group is called in the found-it sentence, singular and plural. */
const TYPE_NOUNS: Record<string, [string, string]> = {
  code: ["code block", "code blocks"],
  model_params: ["model setting", "model settings"],
  result: ["result", "results"],
  agent_config: ["subagent", "subagents"],
  integration: ["tool", "tools"],
  document: ["file", "files"],
};

/** RT-10: what the review says when the file lands as a session of the build. */
export const INTAKE_SESSION_COPY = {
  lands: "Everything you keep becomes a session in the build.",
  steps: " · they become the session's steps",
};

function truncate(text: string, limit = SUMMARY_LIMIT): string {
  const flat = text.trim().replace(/\s+/g, " ");
  return flat.length > limit ? `${flat.slice(0, limit - 1)}…` : flat;
}

/** The first non-empty string in a payload. Shapes differ per type. RT-10: a subagent is known by what it returned, never by its id. */
function payloadSummary(payload: Record<string, unknown>): string | null {
  if (payload?.subagent === true) return typeof payload.returned === "string" && payload.returned.trim() ? truncate(payload.returned) : null;
  for (const value of Object.values(payload ?? {})) {
    if (typeof value === "string" && value.trim()) return truncate(value);
  }
  return null;
}

function plural(count: number, [one, many]: [string, string]): string {
  return `${count} ${count === 1 ? one : many}`;
}

// -----------------------------------------------------------------------------
// Pieces
// -----------------------------------------------------------------------------

/**
 * BG-P11: the shared chip, which also takes this off `border-radius: 100` —
 * the capsule the theme dropped by decision. BG-P05's rule is unchanged: a type
 * the parser learned but this map has not is the fallback rather than an
 * invented hue, and it still renders under its own key.
 */
function TypePill({ typeKey }: { typeKey: string }) {
  const known = PARSER_TYPES[typeKey];
  return <CategoryChip category={known?.category ?? ""} label={known?.label ?? typeKey} />;
}

/**
 * The uncertainty marker.
 *
 * `title` rather than a tooltip component: it is the reason on hover the brief
 * asks for, it works on a keyboard-focused element, and it costs no bundle on
 * the one route that must stay light.
 */
function InferredMark({ reason }: { reason: string | null }) {
  return (
    <span
      title={reason ?? "Inferred by the parser rather than read from the transcript."}
      aria-label={`Inferred: ${reason ?? "not read directly from the transcript"}`}
      tabIndex={0}
      style={{
        ...labelText,
        fontSize: 10,
        textTransform: "none",
        padding: "2px 5px",
        borderRadius: r.chip,
        whiteSpace: "nowrap",
        cursor: "help",
        /* The accent's own measured pair, opaque, rather than a 14% wash of it
           — a tint of the accent over an unknown ground is a pairing nobody
           measured, and on Noon it is close to invisible. */
        backgroundColor: t.action,
        borderWidth: 1,
        borderStyle: "solid",
        borderColor: "transparent",
        color: t.onAction,
      }}
    >
      Guess
    </span>
  );
}

function KeepToggle({
  kept,
  onToggle,
  label,
}: {
  kept: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={kept}
      aria-label={`${kept ? "Discard" : "Keep"} ${label}`}
      onClick={onToggle}
      style={{
        ...labelText,
        fontFamily: "inherit",
        fontSize: 11,
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        flexShrink: 0,
        padding: "3px 6px",
        borderRadius: r.chip,
        cursor: "pointer",
        backgroundColor: kept ? t.evidenceFill : t.recess,
        borderWidth: 1,
        borderStyle: "solid",
        borderColor: kept ? t.evidence : t.line,
        color: kept ? t.evidence : t.text2,
        transition: feedback("background-color", "border-color", "color"),
      }}
    >
      <span aria-hidden style={{ fontSize: 10 }}>{kept ? "✓" : "○"}</span>
      {kept ? "Keep" : "Discard"}
    </button>
  );
}

/** A row that dims when discarded, so the kept set is readable at a glance. */
function rowStyle(kept: boolean): CSSProperties {
  return {
    ...workspaceCard,
    display: "flex",
    alignItems: "flex-start",
    gap: 7,
    padding: "6px 8px",
    opacity: kept ? 1 : 0.42,
    transition: feedback("opacity"),
  };
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <span style={{ ...labelText, textTransform: "none", color: t.text2 }}>
      {children}
    </span>
  );
}

// -----------------------------------------------------------------------------
// Header fields — title and outcome, which are builds columns and not nodes
// -----------------------------------------------------------------------------

function FieldRow({
  name,
  field,
  kept,
  onToggle,
}: {
  name: string;
  field: ProposedField;
  kept: boolean;
  onToggle: () => void;
}) {
  return (
    <div style={rowStyle(kept)}>
      <div style={{ display: "flex", flexDirection: "column", gap: 5, flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
          <span style={{ ...labelText, fontSize: 11, color: t.text2 }}>{name}</span>
          {field.inferred ? <InferredMark reason={field.inferred_reason} /> : null}
        </div>
        <span style={{ ...bodyText, color: t.text, wordBreak: "break-word" }}>
          {field.value}
        </span>
      </div>
      <KeepToggle kept={kept} onToggle={onToggle} label={`the proposed ${name.toLowerCase()}`} />
    </div>
  );
}

// -----------------------------------------------------------------------------
// Events — a count, and a list behind a disclosure
// -----------------------------------------------------------------------------

function EventRow({
  event,
  kept,
  onToggle,
}: {
  event: ProposedEvent;
  kept: boolean;
  onToggle: () => void;
}) {
  return (
    <li style={{ listStyle: "none" }}>
      <div style={rowStyle(kept)}>
        <span
          style={{
            ...labelText,
            fontSize: 11,
            color: t.text2,
            minWidth: 22,
            flexShrink: 0,
            paddingTop: 1,
          }}
        >
          {event.ordinal}
        </span>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1, minWidth: 0 }}>
          <span style={{ ...bodyText, color: t.text, wordBreak: "break-word" }}>
            {truncate(event.payload.text ?? "", 140) || "Empty turn"}
          </span>
          {event.payload.response_summary ? (
            <span style={{ ...bodyText, fontSize: 12, color: t.text2, wordBreak: "break-word" }}>
              ↳ {truncate(event.payload.response_summary, 110)}
            </span>
          ) : null}
          <span style={{ ...labelText, fontSize: 10, color: t.text2 }}>
            turn {event.source_ref.index}
          </span>
        </div>
        {event.inferred ? <InferredMark reason={event.inferred_reason} /> : null}
        <KeepToggle kept={kept} onToggle={onToggle} label={`prompt ${event.ordinal}`} />
      </div>
    </li>
  );
}

function EventSection({
  events,
  selection,
  onChange,
  session,
}: {
  session: boolean;
  events: ProposedEvent[];
  selection: IntakeSelectionState;
  onChange: (next: IntakeSelectionState) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const keptCount = events.filter((event) => selection.eventOrdinals.has(event.ordinal)).length;
  const allKept = keptCount === events.length;

  if (events.length === 0) return null;

  const toggleOne = (ordinal: number) => {
    const next = new Set(selection.eventOrdinals);
    if (next.has(ordinal)) next.delete(ordinal);
    else next.add(ordinal);
    onChange({ ...selection, eventOrdinals: next });
  };

  const toggleAll = () => {
    onChange({
      ...selection,
      eventOrdinals: allKept ? new Set() : new Set(events.map((event) => event.ordinal)),
    });
  };

  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <SectionHeading>The sequence</SectionHeading>

      <div style={{ ...rowStyle(keptCount > 0), alignItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1, minWidth: 0 }}>
          {/* A count, which the theme sets in the data face. */}
          <span style={{ ...dataText, color: t.text }}>
            {plural(events.length, ["prompt in sequence", "prompts in sequence"])}
          </span>
          <span style={{ ...labelText, fontSize: 11, color: t.text2 }}>
            {keptCount === events.length
              ? "All kept"
              : `${keptCount} of ${events.length} kept`}
            {session ? INTAKE_SESSION_COPY.steps : " · they become the build's event sequence"}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          style={{
            ...labelText,
            fontFamily: "inherit",
            fontSize: 11,
            background: "transparent",
            border: "none",
            padding: 0,
            cursor: "pointer",
            /* `--action`, underlined at rest: this is somewhere to go, and
               `--evidence` means a thing was reproduced rather than "press
               me". Colour alone is not an affordance. */
            color: t.action,
            textDecoration: "underline",
            textUnderlineOffset: 3,
            flexShrink: 0,
          }}
        >
          {expanded ? "Hide" : `Show all ${events.length}`}
        </button>

        <KeepToggle kept={allKept} onToggle={toggleAll} label="every prompt" />
      </div>

      {expanded ? (
        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          {events.map((event) => (
            <EventRow
              key={event.ordinal}
              event={event}
              kept={selection.eventOrdinals.has(event.ordinal)}
              onToggle={() => toggleOne(event.ordinal)}
            />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

// -----------------------------------------------------------------------------
// Nodes — grouped by type, every one of them tray material
// -----------------------------------------------------------------------------

function NodeRow({
  node,
  kept,
  onToggle,
}: {
  node: ProposedNode;
  kept: boolean;
  onToggle: () => void;
}) {
  const summary = node.title?.trim() || payloadSummary(node.payload);
  const detail = node.title?.trim() ? payloadSummary(node.payload) : null;

  return (
    <li style={{ listStyle: "none" }}>
      <div style={rowStyle(kept)}>
        <div style={{ display: "flex", flexDirection: "column", gap: 5, flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
            <TypePill typeKey={node.type} />
            {node.inferred ? <InferredMark reason={node.inferred_reason} /> : null}
            <span style={{ ...labelText, fontSize: 10, color: t.text2 }}>
              turn {node.source_ref.index}
            </span>
          </div>
          <span style={{ ...bodyText, color: t.text, wordBreak: "break-word" }}>
            {summary ?? `Untitled ${node.type}`}
          </span>
          {detail ? (
            <span style={{ ...bodyText, fontSize: 12, color: t.text2, wordBreak: "break-word" }}>
              {detail}
            </span>
          ) : null}
          {node.note ? (
            <span style={{ ...bodyText, fontSize: 12, color: t.text2 }}>{node.note}</span>
          ) : null}
        </div>
        <KeepToggle kept={kept} onToggle={onToggle} label={summary ?? node.type} />
      </div>
    </li>
  );
}

function NodeSection({
  nodes,
  selection,
  onChange,
}: {
  nodes: ProposedNode[];
  selection: IntakeSelectionState;
  onChange: (next: IntakeSelectionState) => void;
}) {
  const groups = useMemo(() => {
    const byType = new Map<string, ProposedNode[]>();
    for (const node of nodes) {
      const group = byType.get(node.type) ?? [];
      group.push(node);
      byType.set(node.type, group);
    }
    return [...byType.entries()];
  }, [nodes]);

  if (nodes.length === 0) return null;

  const toggleOne = (localId: string) => {
    const next = new Set(selection.nodeLocalIds);
    if (next.has(localId)) next.delete(localId);
    else next.add(localId);
    onChange({ ...selection, nodeLocalIds: next });
  };

  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <SectionHeading>Pulled out of the replies</SectionHeading>

      {groups.map(([type, group]) => (
        <div key={type} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ ...labelText, fontSize: 11, color: t.text2 }}>
            {plural(group.length, TYPE_NOUNS[type] ?? [type, `${type} items`])}
          </span>
          <ul
            style={{
              listStyle: "none",
              margin: 0,
              padding: 0,
              display: "flex",
              flexDirection: "column",
              gap: 4,
            }}
          >
            {group.map((node) => (
              <NodeRow
                key={node.local_id}
                node={node}
                kept={selection.nodeLocalIds.has(node.local_id)}
                onToggle={() => toggleOne(node.local_id)}
              />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/** "node 1.2 · params" — where in the file the match was found. */
function secretLocation(secret: SecretWarning): string {
  const subject = secret.where === "event" ? `step ${secret.ref}` : `node ${secret.ref}`;
  return secret.field ? `${subject} · ${secret.field}` : subject;
}

/**
 * Keys and passwords that travelled in the file.
 *
 * IT NEVER BLOCKS THE IMPORT. The scan cannot tell a live key from an example
 * one, and a surface that refused the file would be wrong often enough to teach
 * creators to route around it. Nor does anything here edit the payload: the
 * match is shown already masked by the scanner, and what gets written is what
 * the file said. Import that silently edits a build is a worse failure than
 * import that shows a creator what is in their own file and lets them decide.
 *
 * BG-P24 — `--cat-breakage` ON THE EDGE AND ON THE COUNT, NOT UNDER THE PANEL.
 *
 * It was a 6% red wash inside a 30%-alpha red border, matching the refusal
 * panel's old treatment. On the Noon ground that is a pink box, and the
 * two surfaces then say the same thing in the same voice when they mean
 * different things: the refusal is "this file could not be read" and this is
 * "read this before you publish". So this keeps a 2px breakage edge over the
 * `--recess` ground the review stands on, spends the hue on the COUNT — which
 * is the fact worth stopping at — and leaves the sentence in `--text`.
 *
 * The excerpts are DM Mono from the scale rather than a hand-written monospace
 * stack: a masked key is data, and the theme has one face for that.
 */
function SecretsBanner({ secrets }: { secrets: SecretWarning[] }) {
  if (secrets.length === 0) return null;

  return (
    <section
      data-testid="import-secrets-banner"
      data-visual-slot="intake-secrets"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        padding: "9px 10px",
        backgroundColor: t.recess,
        borderWidth: 1,
        borderStyle: "solid",
        borderColor: t.line,
        borderRadius: r.panel,
        borderLeftWidth: 2,
        borderLeftStyle: "solid",
        borderLeftColor: t.catBreakage,
      }}
    >
      <span style={{ ...eyebrowText, color: t.catBreakage }}>
        {secrets.length === 1 ? "1 possible secret" : `${secrets.length} possible secrets`}
      </span>
      <p style={{ ...bodyText, margin: 0, color: t.text }}>
        Looks like a key or password travelled in this file. Check these before
        you post. Clear them in the fields after import.
      </p>
      <ul
        style={{
          listStyle: "none",
          margin: 0,
          padding: 0,
          display: "flex",
          flexDirection: "column",
          gap: 5,
        }}
      >
        {secrets.map((secret, index) => (
          <li
            key={`${secret.where}-${secret.ref}-${secret.field}-${index}`}
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 6,
              flexWrap: "wrap",
            }}
          >
            <code
              style={{
                ...dataText,
                color: t.text,
                wordBreak: "break-all",
              }}
            >
              {secret.excerpt}
            </code>
            <span style={{ ...dataText, color: t.text2 }}>
              {secretLocation(secret)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// -----------------------------------------------------------------------------
// The review
// -----------------------------------------------------------------------------

interface IntakeProposalProps {
  proposal: TranscriptProposal;
  selection: IntakeSelectionState;
  onChange: (next: IntakeSelectionState) => void;
  onConfirm: () => void;
  /** Take the empty draft instead and throw the proposal away. */
  onSkip: () => void;
  isWriting: boolean;
  error: string | null;
  /**
   * "From Claude, 12 parts and 30 steps" — what wrote the file and how much of
   * it there is. Absent on the transcript path, which has no such provenance to
   * state: it was parsed from a paste, and saying so would be filler.
   */
  sourceLine?: string | null;
  /**
   * MC-03: what a connector send says about itself, in one plain line —
   * "Sent by Claude from what it was given · coverage not known", "From a
   * session file". Facts with a known author, never a score. Absent when the
   * import predates them, and on every other path.
   */
  sendLine?: string | null;
  /**
   * Where kept items land, when it is not the tray.
   *
   * The default sentence is true of every parser that guesses at structure. A
   * Build File carries the structure, so its nodes are placed and telling a
   * creator to go and arrange them would be wrong.
   */
  arrivalNote?: string;
  /** RT-10: it lands as a session of the build, not in the tray. */
  session?: boolean;
  /** Keys and passwords found in the file. Advisory; never blocks the import. */
  secrets?: SecretWarning[];
  /** For the import flow's own tests. Omitted on the transcript path. */
  testId?: string;
  confirmTestId?: string;
  /**
   * SW-04a: what the builder chose for each file the reader could not place, by `looseFilesOf` key: sent with a step (its
   * event's ordinal) or left as its own. Absent: the steps are drawn, and the loose files offer nothing.
   */
  looseChoices?: LooseChoices;
  onLooseChoice?: (key: string, choice: LooseChoice) => void;
  /**
   * MC-13: pieces this import says were copied from posted builds, with the builder's answer about each. The confirm
   * waits until every one is answered. Absent or empty: nothing is asked.
   */
  reuse?: readonly ReuseCredit[];
  reuseAnswers?: ReadonlyMap<string, ReuseAnswer>;
  onReuseAnswer?: (key: string, answer: ReuseAnswer) => void;
}

const NO_ANSWERS: ReadonlyMap<string, ReuseAnswer> = new Map();

/**
 * MC-13: copied work, credited. Each line names the piece, the build and the builder as plain text (never HTML, never a
 * link the file chose: the link is the one OpenBuilds gives each posted build) and asks what the builder did with it.
 */
function ReuseSection({ credits, answers, onAnswer }: { credits: readonly ReuseCredit[]; answers: ReadonlyMap<string, ReuseAnswer>; onAnswer?: (key: string, answer: ReuseAnswer) => void }) {
  if (credits.length === 0) return null;
  return (
    <section data-testid="intake-reuse" style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
      <SectionHeading>{REUSE_COPY.heading}</SectionHeading>
      <p style={{ ...bodyText, ...measure, margin: 0, color: t.text2 }}>{REUSE_COPY.intro}</p>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        {credits.map((credit) => {
          const key = reuseKey(credit);
          const answer = answers.get(key);
          return (
            <li key={key} data-testid="intake-reuse-item" style={{ display: "flex", flexDirection: "column", gap: 5, minWidth: 0 }}>
              <span style={{ ...bodyText, color: t.text, overflowWrap: "anywhere" }}>{creditSentence(credit)}</span>
              <div role="radiogroup" aria-label={creditSentence(credit)} style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {(["unchanged", "changed"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={answer === value}
                    data-testid={`intake-reuse-${value}`}
                    onClick={() => onAnswer?.(key, value)}
                    style={{
                      ...labelText,
                      textTransform: "none",
                      fontFamily: "inherit",
                      minHeight: 32,
                      padding: "0 10px",
                      borderRadius: r.panel,
                      borderWidth: 1,
                      borderStyle: "solid",
                      borderColor: answer === value ? t.action : t.line,
                      backgroundColor: answer === value ? tokenAlpha("action", 0.12) : "transparent",
                      color: answer === value ? t.text : t.text2,
                      cursor: "pointer",
                    }}
                  >
                    {REUSE_COPY[value]}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * SW-04a: the prompts as the groups they land as, drawn by the List's own tile with SW-02's numbers, then the files the reader
 * could not place under "Not sent with a step".
 */
function StepsSection({ proposal, choices, onChoice, phone }: { proposal: TranscriptProposal; choices: LooseChoices; onChoice?: (key: string, choice: LooseChoice) => void; phone: boolean }) {
  const preview = useMemo(() => proposalPreview(proposal, choices), [proposal, choices]);
  const view = useMemo(() => readerViewOf({ making: preview.making as never }, preview.tree, new Map()), [preview]);
  const loose = useMemo(() => looseFilesOf(proposal).filter((file) => !choices.has(file.key)), [proposal, choices]);
  // Only a reader that places files has groups to show; a plain transcript keeps its count alone (twenty turns are not twenty rows).
  if (preview.steps.size === 0 || !view || !proposalPlacesFiles(proposal.events)) return null;
  const targets = [...preview.steps.values()];
  const eventOf = new Map([...preview.steps.entries()].map(([ordinal, step]) => [step.id, ordinal] as const));
  return (
    <section data-testid="intake-steps" style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
      <SectionHeading>The steps</SectionHeading>
      <PieceView piece={{ kind: "session", key: PREVIEW_SESSION }} build={{ id: "", slug: "", title: null }} reader={view} phone={phone} noLink startFolded={preview.steps.size > COLLAPSE_OVER} testId="intake-steps-list" />
      {onChoice ? (
        <UnplacedFiles
          files={loose.map((file) => ({ id: file.key, name: file.item.name, size: file.item.size }))}
          targets={targets}
          suggested={(key) => preview.steps.get(loose.find((file) => file.key === key)?.ordinal ?? -1)?.id ?? null}
          phone={phone}
          onSend={(key, stepId) => {
            const ordinal = eventOf.get(stepId);
            if (ordinal !== undefined) onChoice(key, ordinal);
          }}
          onLeave={(key) => onChoice(key, "own")}
        />
      ) : null}
    </section>
  );
}

export function IntakeProposal({
  proposal,
  selection,
  onChange,
  onConfirm,
  onSkip,
  isWriting,
  error,
  sourceLine,
  sendLine,
  arrivalNote,
  session = false,
  secrets,
  testId,
  confirmTestId,
  looseChoices,
  onLooseChoice,
  reuse,
  reuseAnswers,
  onReuseAnswer,
}: IntakeProposalProps) {
  const { events, nodes, summary, warnings } = proposal;

  /** "20 prompts · 3 code blocks · GPT-4o" — what it found, in one line. */
  const found = useMemo(() => {
    const parts: string[] = [];
    if (events.length) parts.push(plural(events.length, ["prompt", "prompts"]));

    const counts = new Map<string, number>();
    for (const node of nodes) counts.set(node.type, (counts.get(node.type) ?? 0) + 1);
    for (const [type, count] of counts) {
      parts.push(plural(count, TYPE_NOUNS[type] ?? [type, `${type} items`]));
    }

    const model = nodes.find((node) => node.type === "model_params");
    if (model?.title) parts.push(model.title);

    return parts;
  }, [events, nodes]);

  const keptTotal =
    selection.eventOrdinals.size + selection.nodeLocalIds.size;
  const phone = useIsPhone();
  const credits = reuse ?? [];
  const waiting = !allAnswered(credits, reuseAnswers ?? NO_ANSWERS);

  return (
    <div
      {...(testId ? { "data-testid": testId } : {})}
      data-visual-slot="intake-proposal"
      style={{ display: "flex", flexDirection: "column", gap: 13, width: "100%" }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {/* The display face at the section size, which is what this is: the
            page's one heading once a file is in hand. It was the workspace's
            22px Figtree, which is a panel title rather than a page's name. */}
        <h1 style={{ ...sectionHeadText, color: t.text, margin: 0 }}>
          Here is what it found
        </h1>
        {sourceLine ? (
          <p
            data-testid="import-source-line"
            /* Provenance and counts are data — "From Claude, 12 parts and 30
               steps" is the same role as a model name — so both lines are mono
               and the prose below them is not. */
            style={{ ...dataText, margin: 0, color: t.text2 }}
          >
            {sourceLine}
          </p>
        ) : null}
        {sendLine ? (
          <p data-testid="import-send-line" style={{ ...dataText, margin: 0, color: t.text2 }}>
            {sendLine}
          </p>
        ) : null}
        <p style={{ ...dataText, margin: 0, color: t.text2 }}>
          {found.length > 0 ? found.join(" · ") : "Nothing it could split into turns"}
        </p>
        <p style={{ ...bodyText, ...measure, margin: 0, color: t.text2 }}>
          Anything marked <span style={{ color: t.action }}>Guess</span> was inferred
          rather than read — hover it for the reason.{" "}
          {arrivalNote ?? (session ? INTAKE_SESSION_COPY.lands : "Everything you keep lands in the tray, unplaced, for you to arrange.")}
        </p>
      </div>

      <SecretsBanner secrets={secrets ?? []} />
      <ReuseSection credits={credits} answers={reuseAnswers ?? NO_ANSWERS} onAnswer={onReuseAnswer} />

      {warnings.length > 0 ? (
        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: "7px 9px",
            display: "flex",
            flexDirection: "column",
            gap: 4,
            /* The state on a 2px edge over `--recess`, like every other
               noticing surface in this flow. A 5% accent wash behind a list is
               the thing that turns a note into an alert. */
            backgroundColor: t.recess,
            borderWidth: 1,
            borderStyle: "solid",
            borderColor: t.line,
            borderRadius: r.panel,
            borderLeftWidth: 2,
            borderLeftStyle: "solid",
            borderLeftColor: t.action,
          }}
        >
          {warnings.map((warning, index) => (
            /* Keyed by position as well as code: one Build File can raise the
               same code many times — an unknown type per node — and a bare code
               would collide. */
            <li
              key={`${warning.code}-${index}`}
              style={{ ...bodyText, margin: 0, color: t.text2 }}
            >
              {warning.message}
            </li>
          ))}
        </ul>
      ) : null}

      {summary.proposed_title || summary.proposed_outcome ? (
        <section style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <SectionHeading>The build itself</SectionHeading>
          {summary.proposed_title ? (
            <FieldRow
              name="Title"
              field={summary.proposed_title}
              kept={selection.title}
              onToggle={() => onChange({ ...selection, title: !selection.title })}
            />
          ) : null}
          {summary.proposed_outcome ? (
            <FieldRow
              name="Outcome"
              field={summary.proposed_outcome}
              kept={selection.outcome}
              onToggle={() => onChange({ ...selection, outcome: !selection.outcome })}
            />
          ) : null}
          {!selection.title ? (
            <span style={{ ...labelText, fontSize: 11, color: t.text2 }}>
              Without a title the build stays called “Untitled build” until you
              name it.
            </span>
          ) : null}
        </section>
      ) : null}

      <StepsSection proposal={proposal} choices={looseChoices ?? NO_CHOICES} onChoice={onLooseChoice} phone={phone} />
      <EventSection session={session} events={events} selection={selection} onChange={onChange} />
      <NodeSection nodes={nodes} selection={selection} onChange={onChange} />

      {error ? (
        <p
          role="alert"
          style={{
            ...bodyText,
            margin: 0,
            padding: "7px 9px",
            backgroundColor: t.recess,
            borderWidth: 1,
            borderStyle: "solid",
            borderColor: t.line,
            borderRadius: r.panel,
            borderLeftWidth: 2,
            borderLeftStyle: "solid",
            borderLeftColor: t.catBreakage,
            color: t.text,
          }}
        >
          {error}
        </p>
      ) : null}

      {phone ? (
        /* Mobile prompt 25: the one primary is pinned under the bottom inset, full width, on the page shade. A review for a new
           build says "Make the build"; into an existing draft it keeps its count. */
        <>
          <button
            type="button"
            onClick={onSkip}
            disabled={isWriting}
            style={{ alignSelf: "center", minHeight: 44, padding: "0 8px", background: "transparent", border: 0, fontFamily: "inherit", fontSize: 15, color: t.text2, textDecoration: "underline", textUnderlineOffset: 3, cursor: isWriting ? "wait" : "pointer" }}
          >
            Throw this away and start empty
          </button>
          <div style={{ position: "sticky", bottom: 0, zIndex: 10, margin: `0 -${PHONE_MARGIN}px`, padding: `12px ${PHONE_MARGIN}px calc(12px + env(safe-area-inset-bottom))`, background: t.bg }}>
            <BigButton
              main
              full
              {...(confirmTestId ? { "data-testid": confirmTestId } : {})}
              onClick={onConfirm}
              disabled={isWriting || waiting}
              style={{ cursor: isWriting ? "wait" : undefined }}
            >
              {isWriting ? "Adding to the draft…" : waiting ? REUSE_COPY.waiting : keptTotal === 0 ? "Continue with nothing kept" : arrivalNote ? `Add ${keptTotal} to the draft` : "Make the build"}
            </BigButton>
          </div>
        </>
      ) : (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
          paddingTop: 4,
          borderTopWidth: 1,
          borderTopStyle: "solid",
          borderTopColor: t.line,
        }}
      >
        {/* THE REVIEW'S ONE PRIMARY ACTION (BG-P24). It was a `--recess`
            button with a 32%-alpha teal outline and a teal label — a
            SECONDARY treatment on the one control the whole screen exists to
            reach. `--evidence` is also the wrong hue for it: evidence means
            "this was reproduced", and this button means "go". The kit's
            primary Button says both things correctly and carries its own
            slot, so the wrapper span that used to mark it is gone. */}
        <Button
          type="button"
          {...(confirmTestId ? { "data-testid": confirmTestId } : {})}
          onClick={onConfirm}
          disabled={isWriting || waiting}
          style={{ marginTop: 10, cursor: isWriting ? "wait" : undefined }}
        >
          {isWriting
            ? "Adding to the draft…"
            : waiting
              ? REUSE_COPY.waiting
              : keptTotal === 0
              ? "Continue with nothing kept"
              : `Add ${keptTotal} to the draft`}
        </Button>

        <button
          type="button"
          onClick={onSkip}
          disabled={isWriting}
          style={{
            ...labelText,
            fontFamily: "inherit",
            marginTop: 10,
            background: "transparent",
            borderWidth: 0,
            borderStyle: "none",
            padding: 0,
            cursor: isWriting ? "wait" : "pointer",
            color: t.text2,
            textDecoration: "underline",
            textUnderlineOffset: 3,
          }}
        >
          Throw this away and start empty
        </button>
      </div>
      )}
    </div>
  );
}
