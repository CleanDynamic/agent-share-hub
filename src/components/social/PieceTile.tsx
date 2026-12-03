/* CS-07: a piece inside a comment, drawn as the composer's tile (README, "One tile"; CONNECTIVITY.md 4b): a quote above the comment
   box, a quote or suggestion in a posted comment, and the suggestion being edited.

   It is built from `tileRecipes.tsx` (the tile, its head, the number badge, the footer line) and the notepad layer (`KeyText`)
   for the key text. What it draws is a snapshot, not a live step: a comment keeps the piece as it was when it was posted. The List's
   own tile needs a `Step`, and a snapshot is not one; extracting the List's presentational half so both draw from it is CS-01's job,
   which has not run on this branch's main. Until then the recipes are the one design and this component is its second reader. */

import { Link } from "react-router-dom";
import type { CSSProperties, ReactNode } from "react";

import { modelLabel } from "@/lib/models/registry";
import { WORK_COPY, type MarkedWord, type PieceSnapshot } from "@/lib/social";
import { t } from "@/lib/theme/tokens";
import {
  FOOT_FACTS,
  KeyText,
  NumberBadge,
  PROMPT_TEXT,
  QUIET_LINE,
  TILE_BODY,
  TILE_EYEBROW,
  TILE_HEAD,
  TILE_TEXT,
  TILE_TITLE,
  tileStyle,
} from "@/pages/site/compose/tileRecipes";

const KIND_WORD: Record<string, string> = {
  prompt: "Prompt",
  agent: "Agent",
  team: "Team",
  manual: "Manual step",
  code: "Code",
  check: "Check",
  tool: "Tool",
  file: "File",
  decision: "Decision",
  system_prompt: "System prompt",
  dataset: "Dataset",
  repo: "Repo",
  retrieval: "Retrieval",
  session: "Session",
  part: "Part",
};

export const kindWord = (type: string): string => KIND_WORD[type] ?? "Step";

/** Words out are struck through in `t.lit`; words in are highlighted in `t.evidence`. */
const REMOVED: CSSProperties = { textDecoration: "line-through", textDecorationColor: t.lit, textDecorationThickness: 2, color: t.text2 };
const ADDED: CSSProperties = { background: t.evidenceFill, color: t.evidence, borderRadius: 4, boxShadow: `0 0 0 1px ${t.evidenceFill}` };

/** An edit marked against its original: the text as one run, each changed span drawn as it says. */
export function MarkedText({ words }: { words: readonly MarkedWord[] }) {
  return (
    <p data-testid="marked-text" style={{ ...PROMPT_TEXT, color: t.text, whiteSpace: "pre-wrap", overflowWrap: "anywhere", display: "block", WebkitLineClamp: "unset", overflow: "visible" }}>
      {words.map((word, at) =>
        word.mark === "removed" ? (
          <del key={at} data-testid="words-removed" style={REMOVED}>
            {word.text}
          </del>
        ) : word.mark === "added" ? (
          <ins key={at} data-testid="words-added" style={{ ...ADDED, textDecoration: "none" }}>
            {word.text}
          </ins>
        ) : (
          <span key={at}>{word.text}</span>
        ),
      )}
    </p>
  );
}

export interface PieceTileProps {
  /** The number badge's text: "4", "S2", "P1". */
  badge: string;
  /** The piece's place, "Step 4", for the accessible name. */
  name: string;
  snapshot: PieceSnapshot;
  /** "Suggestion" or "Used", after the kind. */
  mark?: string | null;
  /** The key text marked against the original, for a posted suggestion. Absent: the snapshot's text as it is. */
  marked?: readonly MarkedWord[] | null;
  /** The key text as an input (the suggestion box); replaces the snapshot's text. */
  editor?: ReactNode;
  /** The composer's controls for the piece's model or tool, under the key text (the suggestion box). */
  controls?: ReactNode;
  /** The piece menu, or the × that takes a quote off. */
  menu?: ReactNode;
  /** The "Changed since this comment" line, or the removed line. */
  note?: ReactNode;
  phone?: boolean;
  testId?: string;
}

export function PieceTile({ badge, name, snapshot, mark, marked, editor, controls, menu, note, phone = false, testId = "piece-tile" }: PieceTileProps) {
  const text = snapshot.payload.text ?? "";
  const facts = [snapshot.payload.model ? modelLabel(snapshot.payload.model) : null, snapshot.payload.tool ?? null].filter((fact): fact is string => Boolean(fact));
  const title = snapshot.title?.trim() || (snapshot.steps?.length ? `${snapshot.steps.length} ${snapshot.steps.length === 1 ? "step" : "steps"}` : name);
  return (
    <div data-testid={testId} role="group" aria-label={name} style={tileStyle(false, phone)}>
      <div style={TILE_HEAD}>
        <NumberBadge>{badge}</NumberBadge>
        <div style={TILE_TEXT}>
          <span data-testid="piece-tile-kind" style={TILE_EYEBROW}>
            {kindWord(snapshot.type)}
            {mark ? ` · ${mark}` : ""}
          </span>
          <p style={TILE_TITLE}>{title}</p>
        </div>
        {menu}
      </div>
      {editor ? (
        <KeyText phone={phone}>{editor}</KeyText>
      ) : marked && marked.length > 0 ? (
        <KeyText phone={phone}>
          <MarkedText words={marked} />
        </KeyText>
      ) : text ? (
        <KeyText phone={phone}>
          <p style={PROMPT_TEXT}>{text}</p>
        </KeyText>
      ) : snapshot.steps?.length ? (
        <ul data-testid="piece-tile-steps" style={{ ...TILE_BODY, listStyle: "none", margin: 0, padding: 0, paddingLeft: 0 }}>
          {snapshot.steps.slice(0, 4).map((step) => (
            <li key={step.number} style={QUIET_LINE}>
              {`${step.number} · ${step.title}`}
            </li>
          ))}
        </ul>
      ) : null}
      {controls}
      {facts.length > 0 ? (
        <div data-testid="tile-footer" style={{ ...TILE_BODY, paddingLeft: 0 }}>
          <span style={FOOT_FACTS}>{facts.join(" · ")}</span>
        </div>
      ) : null}
      {note}
    </div>
  );
}

/** "Changed since this comment · See Step 4 now": the piece differs from the snapshot; the link is its address. */
export function ChangedSince({ name, to }: { name: string; to: string | null }) {
  return (
    <p data-testid="changed-since" style={QUIET_LINE}>
      {WORK_COPY.changedSince}
      {to ? (
        <>
          {" · "}
          <Link to={to} style={{ color: t.text, textDecoration: "underline", textUnderlineOffset: 3 }}>
            {WORK_COPY.seeNow(name)}
          </Link>
        </>
      ) : null}
    </p>
  );
}

/** The piece is no longer in the build: the comment shows what it kept and says so. */
export function PieceGone() {
  return (
    <p data-testid="piece-gone" style={QUIET_LINE}>
      {WORK_COPY.gone}
    </p>
  );
}
