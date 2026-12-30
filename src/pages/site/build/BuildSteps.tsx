/* UI-P90 — The build and What you need in the refined look, as `design/reference/refined/{dusk,noon}/build-list.html`
   draws them.

   UI-P99: THIS WAS THE REFINED FORK. The current view it forked is deleted and this took its name; what follows was written when both existed, so "the current look" below means the look that has been retired. `StepsList` and `NeedPanel` stay the current look; these take their props (imported, not
   copied), keep their state in the same hook (`useStepsList`), and say the same words in the same order with the same
   accessible names. `BuildView` draws them.

   THE BUILD. A toolbar (List / Map, the counts, the hint), then the session groups: each led by a head (the tool's
   real mark at 20 where the current look has a dot, the "New chat in …" heading 13/500, its meta 12 `--label` and a
   hairline filling the rest) and its step modules. A step is a module: the number in a 24 control tile (Geist Mono
   11), the title 14/500, Copy (secondary 26, no icon); the text 13.5/22 indented 36, four lines then "Read all";
   the paste-ins as a tile indented 36. The result is a module under its own head.

   WHAT YOU NEED. No module: the column on the surface. Sections are an eyebrow over a hairline and rows 48 high; a
   Tools and models row leads with its mark at 28; a file has Download (secondary 26). */

import { useSayCopied } from "@/components/build/justCopied";
import { branchNamesOf } from "@/lib/build/sessionBranches";
import { outputsOfFiles, placeNameOf } from "@/lib/build/stepGroups";
import { refKindOf } from "@/lib/build/postRefs";
import type { BuiltPiece, SetupEntry } from "@/lib/build/placement";
import { scrollBehavior } from "@/lib/theme/motion";
import { NO_HARNESS } from "@/lib/build/harnessWords";
import { PieceActionsProvider, type PieceRef } from "@/components/build/pieceActions";
import { pieceViewerOf, type PieceViewerName } from "@/components/build/pieceViewer/pieceViewerOf";
import type { ViewerStart } from "@/components/build/sessionViewer/BuildViewers";
import type { WorkSize } from "@/lib/openbuilds/types";
import { Fragment, Suspense, lazy, useState, type CSSProperties, type FocusEvent as ReactFocusEvent, type MouseEvent as ReactMouseEvent, type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useContext } from "react";
import { PhonePills } from "@/components/phone/PhonePills";
import { Button } from "@/components/brand/Button";
import { pieceHash } from "@/lib/build/addresses";
import { Link } from "react-router-dom";
import { Notepad, countLine } from "@/components/brand/Notepad";
import { CodeLines } from "@/components/code/CodeLines";
import { CodeMonoLine, CodePartLine } from "../compose/CodePartLine";
import { SessionJump, jumpTo, useCurrentSession } from "@/components/build/SessionJump";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import { Segmented } from "@/components/brand/Segmented";
import { FilterChip } from "@/components/brand/FilterChip";
import { PHONE_MARGIN, PHONE_PILL } from "@/components/shell/chromeSize";
import { Row } from "@/components/brand/Row";
import { MISSING } from "./buildModel";
import { ChangedText } from "@/components/build/ChangedText";
import { ASKS_FOR_LABEL, originLine } from "@/lib/build/promptOrigin";
import { LinksHeldProvider, useLinksOf } from "@/components/build/DefinedLinks";
import { MemberCrumbProvider, useGroupTrail } from "@/components/build/groupTrail";
import { StepWindowKitProvider, useStepWindowKit, type WindowTarget } from "@/components/build/stepWindowKit";
import { groupDefinedBy } from "@/lib/build/groupCopy";
import { copyTo, foldedIn, parseLinkTo } from "@/lib/build/linkGroups";
import { FullPromptWindow, windowPrompts } from "@/components/build/FullPromptWindow";
import { PartWindow } from "@/components/build/PartWindow";
import { CostStrip } from "@/components/build/CostLines";
import { typeLineOf } from "@/lib/build/tileLines";
import { Glyph } from "@/components/brand/Glyph";
import { NeedIcon, NeedName, NeedToUse, needKey, needKinds, needLine, noteGroupOf } from "./needIcon";
import { PICK_ROW_LIT, PICK_ROW_PAD, PICK_ROW_RADIUS } from "../compose/detailsRecipes";
import { centre, focusable, PartRegistryProvider, type PartRegistry } from "@/components/build/partNav";
import { flashOutline } from "@/components/post/RefLinks";
import { borderFor } from "@/lib/theme/partColour";
import { groupKey, groupKind, resultHoldsWord, shownGroups, type SessionGroup } from "@/lib/build/graph";
import { parseRefTo, refTo } from "@/lib/build/thread";
import { STEP_GROUP_COPY } from "@/lib/build/stepGroups";
import type { Step } from "@/lib/build/graph";
import { sessionHeadline, shortDate } from "@/lib/build/readerSteps";
import type { NeedGroup, NeedRow, ReaderFile, ReaderStep } from "@/lib/build/readerSteps";
import { useIsPhone, useWidthTier } from "@/components/shell/useMinWidth";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { hoverFill } from "@/lib/theme/refinedControl";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";
import { listPartsOf } from "../compose/partsModel";
import { BuildList, type BuildListProps } from "../compose/BuildList";
import { dividers, type ListResult } from "../compose/buildListModel";
import { GroupLabelsProvider } from "../compose/groupLabels";
import { sourceSessions } from "../compose/sourcesModel";
import { rowLit, useReaderPost, useSharedSelection } from "./readerSelection";
import { addressedStep, landOnTile, landWhenDrawn, mapTileOf, useSelectionAddress } from "./selectionAddress";
import { PickLight } from "./pickLight";
import { hasBeforeYouSend, BeforeYouSend } from "./BeforeYouSend";
import { modelLabel } from "@/lib/models/registry";
import { stepList } from "@/lib/build/readerSteps";
import { modelRunLine } from "@/lib/build/modelRun";
import { bracketed, changesLine } from "@/lib/build/changes";
import { copiesTogether, copyTogether, isMessage } from "@/lib/build/copyTogether";
import { metaLine, sentModelOf } from "@/lib/build/attachments";
import { MessageMetaLine, ReaderAttachmentStrip } from "@/components/build/AttachmentStrip";
import { TeamLinesContext } from "@/components/build/teamLines";
import type { BuildStepsView } from "./buildModel";
import { DONE } from "@/lib/copy/copy";
import { StepsFullContext, type StepsFull } from "@/pages/site/compose/stepFull";

/** How long the step a chip or an address named stays ringed. */
export const RING_MS = 1200;

/** At most this many rows in a What you need group, then "Show {n} more". */
export const NEED_ROWS = 6;

/** A text past this many words (or lines) is clamped to four lines, so it offers the whole of it. */
export const LONG_WORDS = 40;

export const mono = (size: 11 | 12): CSSProperties => ({ fontFamily: FIGTREE, fontSize: size, lineHeight: "normal", color: t.text2 });

export const stepDomId = (id: string) => `step-${id}`;

export const needDomId = (id: string) => `need-${id}`;

export const isInstructions = (entry: ReaderStep) => entry.step.id.endsWith(":instructions");

export const isContainer = (entry: ReaderStep) => entry.step.kind === "agent" || entry.step.kind === "team";

export const isLong = (step: Step) => step.words > LONG_WORDS || step.text.split("\n").length > 4;

/** The text "Copy the team" puts on the clipboard: each agent, numbered, with its instructions whole. */
export function teamText(entry: ReaderStep): string {
  const parts: string[] = [];
  const visit = (list: readonly ReaderStep[]) => {
    for (const child of list) {
      if (child.step.text) parts.push(`${child.step.number} ${child.title}\n\n${bracketed(child.step.text, child.step.changes)}`);
      visit(child.children.filter((grand) => !isInstructions(grand)));
    }
  };
  visit(entry.children);
  return parts.join("\n\n");
}

/** The words a copy puts on the clipboard for a step: CA-04 P2, a step and what is sent with it, together. */
export const copyTextOf = (entry: ReaderStep): string => (isContainer(entry) ? teamText(entry) : copiesTogether(entry.step) ? copyTogether(entry.step) : bracketed(entry.step.text, entry.step.changes));

export const modelOf = (step: Step): string => (step.model ? modelRunLine(modelLabel(step.model) || step.model, step.modelRun) : "");

/** The names the full prompt window shows on its Uses chips. */
export function namesIn(steps: readonly ReaderStep[]): Record<string, string> {
  const names: Record<string, string> = {};
  const visit = (list: readonly ReaderStep[]) => {
    for (const entry of list) {
      for (const file of entry.attach) names[file.id] = file.name;
      for (const tool of entry.tools) names[tool.id] = tool.name;
      visit(entry.children);
    }
  };
  visit(steps);
  return names;
}

/** `namesIn`, with each session's branch and every made piece (TR-04): either may be an input. The page's windows and the step viewer's read it. */
export function inputNamesOf(steps: readonly ReaderStep[], groups: readonly SessionGroup[], outputs: Readonly<Record<string, readonly { id: string; name: string }[]>> = {}): Record<string, string> {
  return { ...branchNamesOf(groups), ...namesIn(steps), ...Object.fromEntries(Object.values(outputs).flat().map((piece) => [piece.id, piece.name])) };
}

/** The sentence on the right of the head row. */
export function headNote(steps: readonly ReaderStep[]): string {
  const at = steps.findIndex(isContainer);
  if (at < 0) return "copy each step into the chat it names";
  const word = steps[at].step.kind === "team" ? "team" : "agent";
  const before = steps.slice(0, at).map((entry) => entry.step.number);
  return before.length > 0 ? `${stepList(before)} set it up · the ${word} then works by itself` : `the ${word} works by itself`;
}

export interface StepsListProps {
  view: BuildStepsView;
  phone: boolean;
  announce: (text: string) => void;
  /** No tab bar above: draw the section's own head, `Steps` as an h2 over `<counts> · <hint>`. With one, the meta line alone. */
  titled?: boolean;
}

/**
 * What The build keeps between renders, shared by this view and its refined fork (UI-P90): the lens, the step that is
 * ringed, the step open in the full prompt window, where the Map starts, and the lookups the window reads.
 */
/** SW-03 P3: the top-level step a tile sent with a step is part of, by the tile's id; null for a top-level step or none. */
export function groupOfTile(steps: readonly ReaderStep[], id: string): string | null {
  const holds = (list: readonly ReaderStep[]): boolean => list.some((entry) => entry.step.id === id || holds(entry.sentWith) || holds(entry.children));
  return steps.find((entry) => entry.step.id !== id && (holds(entry.sentWith) || holds(entry.children)))?.step.id ?? null;
}

export function useStepsList(view: BuildStepsView, phone: boolean) {
  const { steps } = view;
  const [lens, setLens] = useState<"list" | "map">("list");
  const [ringed, setRinged] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  /** Scroll to a step and ring it for 1.2s. */
  const go = useCallback((id: string) => {
    const at = document.getElementById(stepDomId(id));
    if (!at) return;
    landOnTile(at);
    clearTimeout(timer.current);
    setRinged(id);
    timer.current = setTimeout(() => setRinged(null), RING_MS);
  }, []);

  /* `#node-{id}` in the address: `StepsList` reveals the step (BP-06 `revealStep`) and rings its card. */

  const raw = useMemo(() => steps.map((entry) => entry.step), [steps]);
  const names = useMemo(() => inputNamesOf(steps, view.groups?.length ? view.groups : (view.map?.groups ?? []), view.map?.outputs), [steps, view.groups, view.map]);
  const flat = useMemo(() => {
    const out = new Map<string, ReaderStep>();
    const visit = (list: readonly ReaderStep[]) => list.forEach((entry) => (out.set(entry.step.id, entry), visit(entry.children)));
    visit(steps);
    // SW-05: a piece a session built opens its window like any step.
    visit((view.built ?? []).map((piece) => piece.entry));
    // TR-03: every piece a step brought back opens its window too.
    visit((view.made ?? []).map((piece) => piece.entry));
    return out;
  }, [steps, view.built, view.made]);
  /* Prompt 22: the Map is offered on a phone too, read only, in a well that pans and zooms. */
  const map = lens === "map" && view.mapAvailable;
  return { lens, setLens, ringed, open, setOpen, go, raw, names, flat, map };
}

/** The column to the right of The build: tools and models, files, how it runs, time and other parts. */
export interface NeedPanelProps {
  view: BuildStepsView;
  onOpenOther: (id: string) => void;
  /** The stated rows of the build's facts (`proofDetails`): Details, under the other groups. */
  details?: readonly { label: string; value: string }[];
}

/** The Map is loaded when a reader first chooses it, and not before (UI-P74). UI-P91: its refined fork. */
const ReaderMap = lazy(() => import("./ReaderMap"));
/** MV-06: the Map by moments (`MomentMap`), loaded the same way. `ReaderMap` stays for a view with no sessions to place. */
const MomentMap = lazy(() => import("./MomentMap").then((module) => ({ default: module.MomentMap })));
/** Whether the build has sessions for the Map to place: every build offered the Map does (`mapAvailable` needs two). */
export const placesSessions = (view: Pick<BuildStepsView, "map">): boolean => (view.map?.groups ?? []).length > 0;

/** CS-06: what an address selects on the map: the step's tile, a session's first tile and box, a part's frame. */
const selectedOnMap = (focus: BuildStepsView["focus"]): readonly string[] =>
  !focus ? [] : focus.head === "session" ? [focus.id, ...(focus.key ? [focus.key] : [])] : [focus.id];

/* ── type ── */

const text = (px: number, weight: 400 | 500 | 600, color: string, extra: CSSProperties = {}): CSSProperties => ({
  fontFamily: FIGTREE,
  fontSize: px,
  fontWeight: weight,
  lineHeight: "normal",
  color,
  ...extra,
});

const tnum: CSSProperties = { fontVariantNumeric: "tabular-nums" };

/** A step's parts used to be indented under its number tile. A step is now a row with its head above the text, so nothing is indented (UX-03 follow-up P14). */
const INDENT = 0;

const bareButton: CSSProperties = {
  appearance: "none",
  background: "none",
  border: 0,
  margin: 0,
  padding: 0,
  color: "inherit",
  font: "inherit",
  cursor: "pointer",
  textAlign: "left",
};

/* ── recipes ── */

const tileStyle: CSSProperties = {
  background: t.inset,
  border: `1px solid ${t.tileBorder}`,
  borderRadius: 6,
  boxSizing: "border-box",
  minWidth: 0,
};

/** A reference: 20 high, the tile's fill, radius 4, 11.5. */
const chipStyle: CSSProperties = {
  ...tileStyle,
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  height: 20,
  padding: "0 8px",
  borderRadius: r.chip,
  ...text(12, 400, t.text),
  whiteSpace: "nowrap",
  maxWidth: "100%",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

function Chip({ children }: { children: ReactNode }) {
  return <span style={chipStyle}>{children}</span>;
}

/** A secondary 24 that is a link: Download, in the step card's head. The shared Button, as an anchor. */
function DownloadButton({ href, name, label = "Download" }: { href: string; name: string; label?: string }) {
  const phone = useIsPhone();
  return (
    <Button variant="secondary" size={phone ? 44 : 28} href={href} data-hit="" aria-label={`${label} ${name}`} {...{ download: name }}>
      {label}
    </Button>
  );
}

/** An underlined text button: "Read all", "See the team in Map". */
function ReadAll({ onRead, label = "Read all", expanded }: { onRead: () => void; label?: string; expanded?: boolean }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      data-hit=""
      onClick={onRead}
      aria-expanded={expanded}
      {...handlers}
      style={{
        ...bareButton,
        height: 24,
        ...text(13, 500, t.text),
        textDecoration: "underline",
        textUnderlineOffset: 3,
        textDecorationColor: state.hovered ? t.text2 : t.line,
        ...ring(state.focusVisible),
      }}
    >
      {label}
    </button>
  );
}

/** Synth 08: a step's titled text boxes, one row each on Raised (radius 8, 6px 10px): the title 13/500 and its length in mono
    13 Text 3 ("512 characters"). Pressing a row opens the notepad read only, sized to the text. A box with no title is not here. */
function TitledBoxes({ boxes, indent = INDENT, context }: { boxes: readonly { title: string; text: string }[]; indent?: number; /** What the boxes belong to, for the phone's notepad: "Prompt · Order helper". */ context?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const rows = useRef<(HTMLButtonElement | null)[]>([]);
  if (boxes.length === 0) return null;
  const current = open === null ? null : boxes[open];
  return (
    <div data-testid="titled-boxes" style={{ display: "flex", flexDirection: "column", gap: 4, paddingLeft: indent }}>
      {boxes.map((box, index) => (
        <TitledBoxRow key={`${index}:${box.title}`} box={box} buttonRef={(node) => (rows.current[index] = node)} onOpen={() => setOpen(index)} />
      ))}
      <Notepad
        open={current !== null}
        onClose={() => setOpen(null)}
        field={current?.title ?? ""}
        value={current?.text ?? ""}
        title={current?.title}
        context={context}
        returnFocusTo={{ get current() { return open === null ? null : rows.current[open]; } }}
      />
    </div>
  );
}

function TitledBoxRow({ box, buttonRef, onOpen }: { box: { title: string; text: string }; buttonRef: (node: HTMLButtonElement | null) => void; onOpen: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      ref={buttonRef}
      type="button"
      data-testid="titled-box"
      aria-haspopup="dialog"
      onClick={onOpen}
      {...handlers}
      style={{
        ...bareButton,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        width: "100%",
        minHeight: 32,
        boxSizing: "border-box",
        padding: "6px 10px",
        borderRadius: 8,
        background: state.hovered ? hoverFill(t.control) : t.control,
        textAlign: "left",
        cursor: "pointer",
        ...ring(state.focusVisible),
      }}
    >
      <span style={{ ...text(13, 500, t.text), minWidth: 0, overflowWrap: "anywhere" }}>{box.title}</span>
      <span style={{ fontFamily: DM_MONO, fontSize: 13, color: t.label, whiteSpace: "nowrap", flexShrink: 0 }}>{countLine(box.text.length)}</span>
    </button>
  );
}

/** The text at 15/22 in Text 2 under the step's title: four lines, then the meta line (its word count, 13 Text 3) and "Read all". */
function StepText({ step, onRead, alone = false, indent = INDENT }: { step: Step; onRead: () => void; alone?: boolean; indent?: number }) {
  const long = isLong(step);
  /* Prompt 22: three lines on a phone, four above it. */
  const { phone } = useContext(TeamLinesContext);
  const kindWord = stepHead(step).label.split(" · ").pop() as string;
  const boxes = step.boxes && step.boxes.length > 0 ? <TitledBoxes boxes={step.boxes} indent={indent} context={[kindWord, step.title].filter(Boolean).join(" · ")} /> : null;
  // A prompt recorded as a message: its attachments where they sat, the text, then one meta line.
  const strip = step.attachments?.length ? <ReaderAttachmentStrip attachments={step.attachments} phone={phone} indent={indent} /> : null;
  const meta = isMessage(step) ? <MessageMetaLine line={metaLine(sentModelOf(step), step.settings, step.context)} indent={indent} /> : null;
  if (!step.text) return strip || meta ? <>{boxes}{strip}{meta}</> : boxes;
  return (
    <>
      {boxes}
      {step.attachmentsAt === "after" ? null : strip}
      {step.origin || step.asksFor ? (
        <p data-testid="prompt-origin" style={{ ...text(13, 400, t.label), margin: 0, paddingLeft: indent }}>
          {[step.origin ? originLine(step.origin) : null, step.asksFor ? ASKS_FOR_LABEL[step.asksFor] : null].filter(Boolean).join(" · ")}
        </p>
      ) : null}
      <p
        data-testid="step-text"
        style={{
          ...text(15, 400, t.text2),
          margin: 0,
          paddingLeft: indent,
          lineHeight: "22px",
          whiteSpace: "pre-wrap",
          overflowWrap: "anywhere",
          ...(long ? { display: "-webkit-box", WebkitLineClamp: phone ? 3 : 4, WebkitBoxOrient: "vertical" as const, overflow: "hidden" } : null),
        }}
      >
        <ChangedText text={step.text} changes={step.changes} />
      </p>
      {step.attachmentsAt === "after" ? strip : null}
      {meta}
      {step.changes?.length ? (
        <p data-testid="changes-line" style={{ ...text(13, 400, t.label), margin: 0, paddingLeft: indent }}>
          {changesLine(step.changes.length)}
        </p>
      ) : null}
      {long ? (
        <div style={{ display: "flex", alignItems: "center", gap: 12, paddingLeft: indent }}>
          <span style={text(13, 400, t.label, tnum)}>{step.words} words</span>
          <ReadAll onRead={onRead} />
        </div>
      ) : alone ? (
        <div style={{ ...text(13, 400, t.label, tnum), paddingLeft: indent }}>{step.words} words</div>
      ) : null}
    </>
  );
}

/* ── the paste-ins ── */

function AttachDownload({ file }: { file: ReaderFile }) {
  return file.download ? <DownloadButton href={file.download} name={file.name} /> : null;
}

/* ── tiles sent with a step (CA-04 P2) ── */

/** A tile's kind as its row says it. */
const TILE_KIND: Record<string, string> = { prompt: "Prompt", code: "Code", file: "File", manual: "Manual step", check: "Check", agent: "Agent", team: "Team", tool: "Tool", decision: "Decision" };

/**
 * UX-03 P3: one label per step. The head is "Step <n> · <Type>", `n` exactly as the step is numbered ("2", "3.1"), and the type
 * the first words of the composer's type line. What the type line says after them ("Python · 12 lines") is `rest`, drawn under
 * the head, so nothing is said twice.
 */
export function stepHead(step: Step): { label: string; rest: string } {
  const [kind, ...more] = typeLineOf(step).split(" · ");
  const word = kind || TILE_KIND[step.kind] || step.kind;
  // TR-03: a piece inside a step is named by its number and its step, "4.2 · Code · Step 4".
  if (step.madeIn) return { label: placeNameOf(step.number, refKindOf(step)), rest: more.join(" · ") };
  return { label: step.number ? `Step ${step.number} · ${word}` : word, rest: more.join(" · ") };
}

/** What is sent with a step, indented 36 under its text as the paste-ins are, each able to hold more, indented again. */
function SentWith({ entries, ctx }: { entries: readonly ReaderStep[]; ctx: Ctx }) {
  if (entries.length === 0) return null;
  return (
    <div data-testid="sent-with" style={{ marginLeft: INDENT, display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      {entries.map((entry) => (
        <SentWithTile key={entry.step.id} entry={entry} ctx={ctx} />
      ))}
    </div>
  );
}

function SentWithTile({ entry, ctx }: { entry: ReaderStep; ctx: Ctx }) {
  const { step } = entry;
  const file = entry.file ?? null;
  const name = step.kind === "file" || step.kind === "code" ? (step.filename ?? step.title ?? step.language ?? null) : step.title;
  return (
    <div id={stepDomId(step.id)} data-testid="sent-with-tile" data-kind={step.kind} style={{ ...tileStyle, padding: "8px 12px", display: "flex", flexDirection: "column", gap: 6, minWidth: 0, ...colourEdge(step.colour, false) }}>
      <span style={{ ...text(12, 400, t.label), padding: "4px 0" }}>{`Attached to ${step.inside?.label ?? "this step"}`}</span>
      {step.kind === "file" ? (
        <div style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 32, minWidth: 0 }}>
          <span style={text(12, 400, t.text2)}>attach</span>
          <Chip>{file?.name ?? name ?? "a file"}</Chip>
          <span style={{ flexGrow: 1 }} />
          {file ? <AttachDownload file={file} /> : null}
        </div>
      ) : (
        <>
          <span style={{ ...text(12, 500, t.text), overflowWrap: "anywhere" }}>{[TILE_KIND[step.kind] ?? step.kind, name].filter(Boolean).join(" · ")}</span>
          {step.kind === "code" ? (
            <>
              <CodeMonoLine step={step} />
              <CodePartLine step={step} />
            </>
          ) : step.text ? (
            <StepText step={step} indent={0} onRead={() => ctx.read(step.id)} />
          ) : null}
        </>
      )}
      <SentWith entries={entry.sentWith} ctx={ctx} />
    </div>
  );
}

/* ── the heads ── */

/* ── a session's setup (CA-04 P4) ── */

/** A chat's head, with Setup at its end when the session has one: closed until asked, then its rows under the head. */
type SessionChat = Extract<NonNullable<ReaderStep["chat"]>, { kind: "new" }>;

/* ── the modules ── */

interface Ctx {
  view: StepsListProps["view"];
  phone: boolean;
  announce: (text: string) => void;
  ringed: string | null;
  go: (id: string) => void;
  read: (id: string) => void;
}

/** The chip's word for a step: its kind's name. */

/* ── The build ── */

/** CA-06 P4: a coloured tile's edge, through the one helper; the ring wins while a link or an address names it. */
const colourEdge = (colour: string | undefined, ringed: boolean): CSSProperties | null => (colour && !ringed ? borderFor(colour) : null);

const column = (gap: number): CSSProperties => ({ display: "flex", flexDirection: "column", gap, minWidth: 0 });

/** One session of the build, as the page needs it besides the List: its fold, its place in the session list, and the steps in it. */
interface ReaderSession {
  key: string;
  number: number;
  label: string;
  /** The maker left it folded. */
  collapsed: boolean;
  /** Its steps' ids, nested ones included. */
  stepIds: string[];
  chat: SessionChat;
}

/**
 * The sessions in the order the build reads them: each prompt that starts a session (`entry.chat`), with the steps up to the
 * next one. CA-14 P1: a session of the maker's with no step is one too, so the numbers a reader sees run 1, 2, 3 with none missing.
 */
function sessionsOf(steps: readonly ReaderStep[], all: readonly SessionGroup[] | undefined): ReaderSession[] {
  const out: ReaderSession[] = [];
  const ids = (entry: ReaderStep): string[] => [entry.step.id, ...entry.children.flatMap(ids), ...entry.sentWith.flatMap(ids)];
  for (const entry of steps) {
    const chat = entry.chat?.kind === "new" ? entry.chat : null;
    if (chat) out.push({ key: chat.key, number: chat.number, label: chat.title ?? chat.tool ?? NO_HARNESS, collapsed: Boolean(chat.collapsed), stepIds: [], chat });
    out[out.length - 1]?.stepIds.push(...ids(entry));
  }
  for (const group of shownGroups(all ?? []).filter((entry) => entry.stepNumbers.length === 0 && groupKind(entry) === "typed")) {
    const key = groupKey(group);
    if (out.some((entry) => entry.key === key)) continue;
    const chat: SessionChat = { kind: "new", tool: group.tool, model: group.model, session: group.number, number: group.number, date: shortDate(group.startedAt), startedAt: group.startedAt, typed: false, headline: sessionHeadline(group.number, group.tool), detail: "", setup: [], key, ...(group.title ? { title: group.title } : null), ...(group.colour ? { colour: group.colour } : null), collapsed: false, tiles: 0 };
    const at = out.findIndex((entry) => entry.number > group.number);
    out.splice(at < 0 ? out.length : at, 0, { key, number: group.number, label: group.title ?? group.tool ?? NO_HARNESS, collapsed: false, stepIds: [], chat });
  }
  return out;
}

/** CS-02: the words a titled box row opens, by the field it is on (the names the tile's window gives its boxes). */
export function boxTextOf(step: Step, field: string): string {
  const own = /^box:(\d+)$/.exec(field);
  if (own) return step.boxes?.[Number(own[1])]?.text ?? "";
  const title = step.boxTitles?.find((box) => box.field === field)?.title;
  const key = field.trim().toLowerCase();
  if (key === "response" || key === "response summary") return step.reply ?? "";
  if (key === "prompt" || key === "instructions") return step.text;
  if (key === "model settings") return step.settings?.instructions ?? "";
  return step.boxes?.find((box) => box.title === title)?.text ?? "";
}

/** ST-02: the step viewer is asked for when a step is pressed. */
const loadViewer = () => import("@/components/build/sessionViewer/BuildViewers");
const BuildViewers = lazy(loadViewer);
/** VW-03 to VW-05: a made file's, the live result's and the code's. */
const PieceViewers = lazy(() => import("@/components/build/pieceViewer/PieceViewers"));

/** The Result as the List draws it (the map's own mapping, `ReaderMap`). */
const listResultsOf = (view: BuildStepsView): ListResult[] => view.results.map((result) => ({ id: result.id, title: result.title, holds: resultHoldsWord(result.facts), facts: result.facts, from: result.from }));

const none = () => undefined;
const no = async () => false;

/** BP-03 Part 4 (BP README Decision 5): the toggle beside List and Map. */
export const EXPAND_ALL_COPY = { expand: "Expand all", collapse: "Collapse all" } as const;
/** Brings the post back once its header has hidden it. */
export const SHOW_POST_COPY = "Show post";

/** The build's head: a chip in it, and a phone's. */
const BAR_CHIP: CSSProperties = { background: t.module, color: t.text, fontWeight: 500 };
const BAR_CHIP_PHONE: CSSProperties = { height: PHONE_PILL, minHeight: PHONE_PILL, fontSize: 14 };
/** `PhonePills` keeps this under its pills; the chips beside them do too, so the two stand level, and as far apart when they wrap. */
const PILLS_BELOW = 10;

/**
 * The build's head: what it holds as a fact, Show post while the post is hidden, Expand all, and List and Map. It says that Show post is
 * drawn here (`drawsShow`), which is what lets the post hide whole. It reads the hidden post itself, so a press draws this again and
 * not the List. What moves to make room for Show post slides (`postMotion.ts`).
 */
function StepsBar({ words, phone, mapAvailable, expandAll, lens, onLens }: { words: string; phone: boolean; mapAvailable: boolean; /** Null beside the Map, and with no sessions. */ expandAll: ReactNode; lens: "list" | "map"; onLens: (lens: "list" | "map") => void }) {
  const post = useReaderPost();
  const drawsShow = post?.drawsShow;
  useLayoutEffect(() => drawsShow?.(), [drawsShow]);
  const showPost = post?.hidden ? (
    <FilterChip id={post.showId} data-testid="show-post" label={SHOW_POST_COPY} expands={{ open: false, controls: post.groupId }} onClick={() => post.setHidden(false)} style={{ ...BAR_CHIP, ...(phone ? { ...BAR_CHIP_PHONE, marginRight: expandAll ? 0 : PHONE_MARGIN } : null) }} />
  ) : null;
  const drawn = mapAvailable || expandAll || showPost;
  const lenses: { value: "list" | "map"; label: string }[] = [
    { value: "list", label: "List" },
    { value: "map", label: "Map" },
  ];
  return (
    <div ref={post?.parts.bar} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
      <h2 data-testid="steps-meta" style={{ ...text(20, 600, t.text), lineHeight: "24px", margin: 0, ...(phone ? { letterSpacing: "-0.01em" } : null) }}>
        {words}
      </h2>
      {phone && drawn ? (
        /* BP-03 Part 4: on a phone Expand all stands at the right of the pill row, in line with the Rebuild pill's edge. Show post stands
           before it, and where the row has no room for both they go under it together. */
        <div style={{ flexBasis: `calc(100% + ${2 * PHONE_MARGIN}px)`, margin: `-8px -${PHONE_MARGIN}px -4px`, display: "flex", flexWrap: "wrap", alignItems: mapAvailable ? "flex-end" : "center", justifyContent: "space-between", minWidth: 0 }}>
          {mapAvailable ? (
            /* The pills keep a margin's width clear after Map; the chips need half of it, which is what lets all four stand in one row at 390. */
            <div style={{ minWidth: 0, marginRight: -PHONE_MARGIN / 2 }}>
              <PhonePills<"list" | "map"> label="How to look at the build" pills={lenses} value={lens} onChange={onLens} />
            </div>
          ) : null}
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginLeft: "auto", paddingBottom: mapAvailable ? PILLS_BELOW : 0 }}>
            {showPost}
            {expandAll}
          </div>
        </div>
      ) : null}
      {!phone && drawn ? (
        /* BP-03 Part 4: on a computer Expand all stands before the List and Map control, at its height; Show post stands before both. */
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {showPost}
          {expandAll}
          {mapAvailable ? <Segmented<"list" | "map"> label="How to look at the build" items={lenses} value={lens} onChange={onLens} size={28} fontSize={13} /> : null}
        </div>
      ) : null}
    </div>
  );
}

/** The line under the Map's head. BP-07: at 1024 and up a click fills Details and a double click opens the step. */
export const MAP_HINT_COPY = {
  pick: "Click a tile for its details, double-click to read it",
  click: "Click a tile to read it",
  tap: "Tap a tile to read it",
} as const;

export function StepsList({ view, phone, announce, titled = false }: StepsListProps) {
  /** WD-00 follow-up: what each session built, so a built piece opens its window as a step does. */
  const builtPieces = useMemo(() => [...(view.built ?? []), ...(view.made ?? [])].map((piece) => ({ step: piece.entry.step, madeBy: piece.madeBy, session: piece.session })), [view.built, view.made]);
  const { steps } = view;
  const local = useStepsList(view, phone);
  const { lens, setLens, ringed, open, setOpen, go, raw, names, flat, map } = local;

  /* LP-05: the groups the build's links make, and the loops whose folded turns are shown, for this visit. */
  const windowOutputs = useMemo(() => (view.map ? (view.map.outputs ?? outputsOfFiles(raw, view.map.files)) : undefined), [view.map, raw]);
  const linkBuild = useMemo(() => ({ steps: raw, groups: view.groups ?? view.map?.groups, names, outputs: windowOutputs, built: builtPieces, tree: view.tree, credit: view.credit }), [raw, view.groups, view.map, names, windowOutputs, builtPieces, view.tree, view.credit]);
  const held = useLinksOf({ making: view.making, build: linkBuild });
  const [openLoops, setOpenLoops] = useState<ReadonlySet<string>>(() => new Set());
  const showTurn = (id: string) => {
    const loop = foldedIn(held.groups, id)?.id;
    if (loop) setOpenLoops((before) => (before.has(loop) ? before : new Set([...before, loop])));
  };

  /* CS-02 (README Decision 7): 1024 and up, Details stands beside the List and a click selects; below that, and on a phone,
     a click or tap opens the step's window at once. BP-07: the Map does the same. */
  const tier = useWidthTier();
  const detailsShown = !phone && tier !== "stacked";
  const hint = map ? (phone ? MAP_HINT_COPY.tap : detailsShown ? MAP_HINT_COPY.pick : MAP_HINT_COPY.click) : headNote(steps).replace(/^./, (c) => c.toUpperCase());
  const shared = useSharedSelection();
  const [ownSelected, setOwnSelected] = useState<string | null>(null);
  const selectedId = shared ? shared.selectedId : ownSelected;
  const select = (id: string | null) => (shared ? shared.select(id) : setOwnSelected(id));
  /* CN-11: the step selected, here or on any map, is the page's address. */
  useSelectionAddress(selectedId, Boolean(shared));

  /* BP-03 (README Decision 2): every session starts folded, whatever the builder left open for the composer; a reader can fold
     or open any of them, for this visit only. */
  const sessions = sessionsOf(steps, view.groups);
  const [foldedKeys, setFolded] = useState<ReadonlySet<string>>(() => new Set(sessions.map((session) => session.key)));
  const unfold = (key: string | undefined) => {
    if (key) setFolded((before) => (before.has(key) ? new Set([...before].filter((entry) => entry !== key)) : before));
  };
  /** The session that holds a step, a tile inside one, or a piece a session built. */
  const topIds = useMemo(() => new Set(steps.map((entry) => entry.step.id)), [steps]);
  /** TR-03: the top-level step a piece is inside: by its nesting, or the step that brought it back. Null for a step of its own. */
  const makerOf = useMemo(() => new Map((view.made ?? []).flatMap((piece): [string, string][] => (piece.madeBy ? [[piece.entry.step.id, piece.madeBy.id]] : []))), [view.made]);
  const holderOf = (id: string): string | null => {
    const maker = makerOf.get(id);
    return groupOfTile(steps, id) ?? (maker ? (groupOfTile(steps, maker) ?? maker) : null);
  };
  /** TR-09 Part 3: the session that shows a piece whose producing step was not recorded; the last one when it names none. */
  const unmadeIn = (id: string): string | undefined => {
    const key = Object.entries(view.map?.makerUnknown ?? {}).find(([, pieces]) => pieces.some((piece) => piece.id === id))?.[0];
    return key === "" ? sessions[sessions.length - 1]?.key : key;
  };
  const sessionHolding = (id: string): string | undefined => sessions.find((session) => session.stepIds.includes(id) || session.stepIds.includes(holderOf(id) ?? ""))?.key ?? view.built?.find((piece) => piece.entry.step.id === id)?.session ?? unmadeIn(id);
  /* CA-17 P6: with two or more parts each part has its head, as in the composer, without its controls. */
  const theme = useResolvedTheme();
  const partsModel = useMemo(() => listPartsOf(view.making, view.groups ?? [], theme), [view.making, view.groups, theme]);
  const [foldedParts, setFoldedParts] = useState<ReadonlySet<string>>(() => new Set((partsModel?.list ?? []).filter((part) => part.view.collapsed).map((part) => part.view.key)));
  /* BP-04 (README Decision 4): the steps shown in full, for this visit. The page keeps them, so a step stays shown in full while its
     session folds and opens again, and the window's Back and Next never change them. */
  const [fullIds, setFull] = useState<ReadonlySet<string>>(() => new Set());
  /* LC-04 (Decision 6): Expand all opened every step. While it is on, Collapse all is the one control that puts them back, so no step draws its own Show less. */
  const [expandedAll, setExpandedAll] = useState(false);
  /* BP-03 Part 4, BP-04: Expand all opens every part, every session and every step in full; it then reads Collapse all, which folds
     every session and puts every step back to its short form. It is pressed while every session is open. */
  const allOpen = sessions.length > 0 && sessions.every((session) => !foldedKeys.has(session.key));
  const toggleAll = () => {
    if (allOpen) {
      setFolded(new Set(sessions.map((session) => session.key)));
      setFull(new Set());
      setOpenLoops(new Set());
      setExpandedAll(false);
    } else {
      setFolded(new Set());
      setFoldedParts(new Set());
      setOpenLoops(new Set(held.groups?.all.map((group) => group.id)));
      setFull(new Set([...steps.map((entry) => entry.step.id), ...(view.built ?? []).map((piece) => piece.entry.step.id)]));
      setExpandedAll(true);
    }
  };
  /* Expand all is on while it reads Collapse all: folding one session turns it off, and each open step's own Show less comes back. */
  const allShown = expandedAll && allOpen;
  const stepsFull = useMemo<StepsFull>(
    () => ({
      isFull: (id) => fullIds.has(id),
      toggle: (id) => setFull((before) => { const next = new Set(before); if (next.has(id)) next.delete(id); else next.add(id); return next; }),
      all: allShown,
    }),
    [fullIds, allShown],
  );
  const expandAll =
    sessions.length > 0 ? (
      <FilterChip
        data-testid="expand-all"
        label={allOpen ? EXPAND_ALL_COPY.collapse : EXPAND_ALL_COPY.expand}
        on={allOpen}
        onClick={toggleAll}
        style={{ ...BAR_CHIP, ...(phone ? { ...BAR_CHIP_PHONE, marginRight: PHONE_MARGIN } : null) }}
      />
    ) : null;
  /* CA-14 P6: a build with three sessions or more has the session list for its readers; it costs them nothing, so it is always on. */
  const jumpItems = sessions.map((session) => ({ key: session.key, number: session.number, label: session.label, ...(partsModel ? { group: partsModel.titles.get(partsModel.partOf.get(session.key) ?? partsModel.list[0].view.key) } : null), steps: steps.filter((entry) => session.stepIds.includes(entry.step.id)).map((entry) => ({ id: entry.step.id, number: entry.step.number, title: entry.title })) }));
  const headOf = (key: string) => document.querySelector<HTMLElement>(`[data-session-key="${key}"] [data-testid="session-head"]`);
  const inView = useCurrentSession(jumpItems.map((item) => item.key), headOf);

  /* CA-06 P3: a link in the post opens its part's window once the part is in view: a prompt the full prompt
     window, anything else the part window. */
  const [part, setPart] = useState<string | null>(null);
  const [fromPost, setFromPost] = useState(false);
  const shown = useRef<string | null>(null);
  const backing = useRef(false);
  /** The tile that opened the window: focus goes back to it when the window closes. */
  const opener = useRef<string | null>(null);
  /* CS-16: a session's name that opened its window takes focus back when the window closes. */
  const sessionOpener = useRef<HTMLElement | null>(null);
  /* A tile a link, an address or a window names is never left inside a folded session. */
  const targetId = open ?? ringed ?? (part ? (parseRefTo(part)?.kind === "node" ? (parseRefTo(part)?.id ?? null) : null) : null);
  useEffect(() => {
    if (!targetId) return;
    unfold(sessionHolding(targetId) ?? sessionHolding(holderOf(targetId) ?? ""));
    showTurn(targetId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetId]);
  /* BP-06 Part 4: a step picked while it is hidden opens its part and its session, through the same state a click on their heads
     changes, so it lasts for this visit only; then the step comes into view and is rung. Its address uses it (BP-07 the Map's).
     Picking a row in What you need never calls it. */
  const revealFrame = useRef(0);
  useEffect(() => () => window.cancelAnimationFrame(revealFrame.current), []);
  /** The part and the session holding a step, opened if they are folded. */
  const openHolders = (id: string) => {
    const key = sessionHolding(id) ?? sessionHolding(holderOf(id) ?? "");
    const partKey = key ? partsModel?.partOf.get(key) : undefined;
    if (partKey) setFoldedParts((before) => (before.has(partKey) ? new Set([...before].filter((entry) => entry !== partKey)) : before));
    unfold(key);
    showTurn(id);
  };
  const revealStep = (id: string) => {
    openHolders(id);
    // SW-03 P3 (README Decision 12): a tile inside a step has no card of its own: its group is scrolled to and rung.
    const group = holderOf(id);
    // BP-03's look for the card until it is drawn: a part or a session that opens draws its tiles a frame or two later.
    window.cancelAnimationFrame(revealFrame.current);
    let tries = 0;
    const land = () => {
      if (document.getElementById(stepDomId(id))) go(id);
      else if (group && document.getElementById(stepDomId(group))) go(group);
      // TR-04: a tool or a file no step made has no tile: its row in What you need is what a link to it lands on.
      else if (!group && !sessionHolding(id) && document.getElementById(needDomId(id))) document.getElementById(needDomId(id))?.scrollIntoView?.({ behavior: scrollBehavior(), block: "center" });
      else if (++tries < 30) revealFrame.current = window.requestAnimationFrame(land);
    };
    land();
  };
  /** TR-11: a step chosen in Contents: selected, its part and session opened, and brought into view, as its address does. */
  const goToStep = (id: string) => {
    if (detailsShown) select(id);
    revealStep(id);
  };
  /* `#node-<id>` names a step (CS-06, SW Decision 12): it is revealed and rung. A part that is not a step is What you need's row. */
  const addressed = view.focus && !view.focus.head ? `${view.focus.id}:${view.focus.n}` : null;
  useEffect(() => {
    if (!view.focus || view.focus.head) return;
    /* MV-06: on the Map by moments, the step is selected, which the Map rings, as `ReaderMap` rang what an address named. */
    /* CN-11: on the List too, so a reload brings the selection back. An old address the reader has since moved on from is not. */
    if ((map && placesSessions(view)) || (flat.has(view.focus.id) && addressedStep() === view.focus.id)) select(view.focus.id);
    revealStep(view.focus.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addressed]);

  /* CS-06: `#session-<key>` and `#part-<key>`: the session (and the part holding it) opens, its head comes to the middle and takes focus. */
  const headKey = view.focus?.head ? `${view.focus.head}:${view.focus.key ?? view.focus.id}:${view.focus.n}` : null;
  const landOnHead = (kind: "session" | "part", key: string) => {
    const partKey = kind === "session" ? partsModel?.partOf.get(key) : key;
    if (kind === "session") unfold(key);
    if (partKey) setFoldedParts((before) => (before.has(partKey) ? new Set([...before].filter((entry) => entry !== partKey)) : before));
    // A folded part or session draws its head a frame or two after it opens: look for it until it is there.
    let frame = 0;
    let tries = 0;
    const land = () => {
      const head = kind === "session" ? headOf(key) : document.querySelector<HTMLElement>(`[data-workstream-group="${CSS.escape(key)}"] [data-testid="workstream-head"]`);
      if (!head) {
        if (++tries < 30) frame = window.requestAnimationFrame(land);
        return;
      }
      centre(head);
      head.focus({ preventScroll: true });
      flashOutline(head);
    };
    frame = window.requestAnimationFrame(land);
    return () => window.cancelAnimationFrame(frame);
  };
  useEffect(() => {
    const at = view.focus;
    if (at?.head) return landOnHead(at.head, at.head === "session" ? (at.key ?? "") : at.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headKey]);

  /* ST-04: a press on a step opens the step viewer on it, wherever the press was: the List, the Map, Details, a window's row, a link in
     the post. VW-03 to VW-07: a file or code a step made, a live result and a dataset with sample rows open their own viewer. Any other piece inside a step, a
     built piece, a session and a setup item keep their windows. */
  const [viewing, setViewing] = useState<{ start: ViewerStart | { kind: "piece"; viewer: PieceViewerName }; id: string; from: HTMLElement | null; toPost: boolean } | null>(null);
  const closeViewer = useCallback(() => setViewing(null), []);
  /** LP-12: a piece opened from a group's window goes back to that window, where it was left. */
  const trail = useGroupTrail((to) => {
    setViewing(null);
    setOpen(null);
    setPart(to);
  });
  const closeMember = () => {
    if (!trail.back()) closeViewer();
  };
  /** A comment, a suggestion or an edit goes to the page's own box: every window over it closes, the group's too. */
  const pageKit = useStepWindowKit();
  const clearTrail = trail.clear;
  const kit = useMemo(() => {
    if (!pageKit) return null;
    const gone = () => {
      clearTrail();
      setPart(null);
      setOpen(null);
    };
    const { onEdit, onShareOutput, onRebuild } = pageKit;
    return {
      ...pageKit,
      onComment: (target: WindowTarget) => (gone(), pageKit.onComment(target)),
      onSuggest: (id: string) => (gone(), pageKit.onSuggest(id)),
      ...(onShareOutput ? { onShareOutput: (id: string) => (gone(), onShareOutput(id)) } : null),
      ...(onEdit ? { onEdit: (id: string) => (gone(), onEdit(id)) } : null),
      ...(onRebuild ? { onRebuild: (key: string) => (gone(), onRebuild(key)) } : null),
    };
  }, [pageKit, clearTrail]);
  const cardOnPage = (id: string) => document.getElementById(stepDomId(id)) ?? document.querySelector<HTMLElement>(`[data-tile-id="${CSS.escape(id)}"], [data-node-id="${CSS.escape(id)}"]`);
  const openViewer = (id: string, from: HTMLElement | null = cardOnPage(id), toPost = false): boolean => {
    // VW-07: a dataset with sample rows opens as its table, a step of its own or not. Any other step has the step viewer.
    const own = pieceViewerOf({ made: view.made, results: view.results }, view.viewer?.tree ?? [], id);
    const viewer = topIds.has(id) && own !== "dataset" ? null : own;
    if (!view.viewer || (!viewer && !topIds.has(id))) return false;
    setOpen(null);
    setPart(null);
    setBackToStep(null);
    setViewing({ start: viewer ? { kind: "piece", viewer } : { kind: "step", id }, id, from, toPost });
    return true;
  };
  /** RP-07: the session opens whole. Its menu's button has the focus back. */
  const openWhole = useCallback((key: string, firstStep: string) => {
    const menu = document.activeElement?.closest("[role='menu']");
    setViewing({ start: { kind: "session", key }, id: firstStep, from: document.getElementById(menu?.getAttribute("aria-labelledby") ?? ""), toPost: false });
  }, []);
  const viewerClosed = () => {
    if (trail.moved() || !viewing) return;
    if (viewing.toPost && backTo) return backTo();
    const el = viewing.from?.isConnected ? viewing.from : cardOnPage(viewing.id);
    // RP-07: a session's menu button takes it itself. Tab reaches that button through its row, so `focusable` would give it to the row.
    if (el) (el === viewing.from && el.matches("button") ? el : focusable(el)).focus({ preventScroll: true });
  };
  /** A step's viewer, or its window: a prompt's own, any other step's part window. Selects the step, and remembers it for the way back. */
  const openStep = (id: string, from?: HTMLElement | null) => {
    select(id);
    if (openViewer(id, from)) return;
    opener.current = id;
    if (windowPrompts(raw).some((step) => step.id === id)) setOpen(id);
    else setPart(refTo({ kind: "node", id }));
  };
  /* BP-07 (BP README Decision 13): at 1024 and up a click on a Map tile picks the step: Details shows it and the Map rings it. It
     is opened in the List the one way a step is (`revealStep`): its part and session open now.
     CN-11: whatever was selected, on either, is in view on the one switched to: on the List it is revealed and rung, on the Map
     its tile comes to the middle, as it does on the List. */
  const pickOnMap = (id: string) => {
    select(id);
    openHolders(id);
  };
  const mapWas = useRef(map);
  useEffect(() => {
    if (mapWas.current === map) return;
    mapWas.current = map;
    if (!selectedId) return;
    if (!map) return revealStep(selectedId);
    return landWhenDrawn(() => mapTileOf(selectedId) ?? mapTileOf(holderOf(selectedId) ?? ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);
  /* BP-07: the side column holds Details alone while the Map shows. */
  const setMapShown = shared?.setMapShown;
  useEffect(() => {
    setMapShown?.(map);
    return () => setMapShown?.(false);
  }, [map, setMapShown]);
  const mapSelected = useMemo(() => {
    const addressed = selectedOnMap(view.focus);
    return selectedId && !addressed.includes(selectedId) ? [...addressed, selectedId] : addressed;
  }, [view.focus, selectedId]);

  /* "Open Step 4" in Details. */
  const asked = shared?.request ?? null;
  useEffect(() => {
    // LP-11: a group's label on the Map in the picture viewer asks for its window.
    if (asked && parseLinkTo(asked.id)) goPart(asked.id);
    else if (asked) openStep(asked.id, document.activeElement instanceof HTMLElement ? document.activeElement : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked?.n]);

  /* SW-03a P6 (README Decision 12): `#node-<id>` of a tile inside a step. Under 1024 the group is scrolled to (`useStepsList`) and
     the tile's window opens (the phone sheet under 768), its footer reading "Back to Step 2", which opens the step's window. At 1024
     and up Details stands beside the List, so the tile is selected and Details shows it. */
  const [backToStep, setBackToStep] = useState<string | null>(null);
  const tileFocusKey = view.focus && !view.focus.head && !view.focus.open ? `${view.focus.id}:${view.focus.n}` : null;
  useEffect(() => {
    const at = view.focus;
    if (!tileFocusKey || !at) return;
    const group = holderOf(at.id);
    if (!group && !unmadeIn(at.id)) return;
    if (detailsShown) {
      select(at.id);
      return;
    }
    if (openViewer(at.id)) return;
    shown.current = at.id;
    setBackToStep(group);
    if (windowPrompts(raw).some((step) => step.id === at.id)) setOpen(at.id);
    else setPart(refTo({ kind: "node", id: at.id }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tileFocusKey]);
  const groupNumber = backToStep ? flat.get(backToStep)?.step.number : undefined;
  const backToGroup =
    backToStep && groupNumber
      ? {
          label: STEP_GROUP_COPY.backTo(groupNumber),
          onBack: () => {
            const group = backToStep;
            setBackToStep(null);
            setOpen(null);
            setPart(null);
            if (openViewer(group)) return;
            shown.current = group;
            if (windowPrompts(raw).some((step) => step.id === group)) setOpen(group);
            else setPart(refTo({ kind: "node", id: group }));
          },
        }
      : null;

  /* RE-13: Follow on this page and Carry on open the viewer on the step they are on. A step the builder has since taken out has none, so
     the first is behind the bar, which says so. */
  const making = view.make?.open ?? null;
  useEffect(() => {
    if (!making) return;
    const from = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    openViewer(topIds.has(making.stepId) ? making.stepId : (raw[0]?.id ?? ""), from);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [making?.n]);
  /* Help, sign in and Post leave the viewer for the page's own. */
  const wasMaking = useRef(false);
  useEffect(() => {
    if (wasMaking.current && !making) setViewing(null);
    wasMaking.current = making !== null;
  }, [making]);
  const wasViewing = useRef(false);
  const makingClosed = view.make?.onClosed;
  useEffect(() => {
    if (wasViewing.current && !viewing && making) makingClosed?.();
    wasViewing.current = viewing !== null;
  }, [viewing, making, makingClosed]);

  /** Back to the post was pressed: the post takes focus as the window lets it go. */
  const backTo = view.onBackToPost;
  const openKey = view.focus?.open ? `${view.focus.open}:${view.focus.n}` : null;
  useEffect(() => {
    const requested = view.focus;
    if (!requested?.open) return;
    const target = parseRefTo(requested.open);
    if (!target) return;
    if (target.kind === "node" && openViewer(target.id, undefined, Boolean(requested.fromPost))) return;
    shown.current = requested.id;
    setFromPost(Boolean(requested.fromPost));
    if (target.kind === "node" && windowPrompts(raw).some((step) => step.id === target.id)) setOpen(target.id);
    else setPart(requested.open);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openKey]);
  const back = () => {
    backing.current = true;
    setOpen(null);
    setPart(null);
    setFromPost(false);
  };
  /** A window closed: focus goes back to the tile that opened it (or, for a link, to the part, outlined again). */
  const onCloseAutoFocus = (event: Event) => {
    if (trail.moved()) {
      event.preventDefault();
      // The first step viewer is still loading: focus waits on what opened the group, or it would fall to the page's title and take the page with it.
      if (document.activeElement === document.body) sessionOpener.current?.focus({ preventScroll: true });
      return;
    }
    const head = sessionOpener.current;
    sessionOpener.current = null;
    if (head && !backing.current && head.isConnected) {
      event.preventDefault();
      head.focus({ preventScroll: true });
      return;
    }
    const id = shown.current;
    shown.current = null;
    if (backing.current) {
      event.preventDefault();
      backing.current = false;
      backTo?.();
      return;
    }
    const back = id ?? opener.current;
    opener.current = null;
    if (!back) return;
    const el = document.getElementById(stepDomId(back));
    if (!el) return;
    event.preventDefault();
    focusable(el).focus({ preventScroll: true });
    if (id) flashOutline(el);
  };
  /** LP-05: a group's window, over the page or in place of the window it was asked for in. */
  const openGroup = (to: string) => {
    sessionOpener.current ??= document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    // One of its steps may be opened next.
    if (view.viewer) void loadViewer();
    setOpen(null);
    setPart(to);
  };
  /** A row in a team's or a session's window: that part, in view and open. */
  const goPart = (to: string) => {
    if (parseLinkTo(to)) return (trail.leave(part, to), openGroup(to));
    const target = parseRefTo(to);
    if (!target) return;
    const group = target.kind === "session" ? view.groups?.find((candidate) => groupKey(candidate) === target.id) : undefined;
    const id = group ? steps.find((entry) => group.stepNumbers.includes(entry.step.number))?.step.id : target.id;
    if (!id) return;
    // LP-12: from a group's window the page stays where it is, so closing the piece finds the group as it was.
    const fromGroup = trail.leave(part, to);
    setPart(null);
    if (!fromGroup && target.kind === "node" && topIds.has(id)) openHolders(id);
    if (target.kind === "node" && openViewer(id)) return;
    if (!fromGroup) {
      go(id);
      shown.current = id;
    }
    if (target.kind === "node" && windowPrompts(raw).some((step) => step.id === id)) setOpen(id);
    else setPart(to);
  };

  /* Part 3: a titled box row on a tile opens the read-only notepad: the field's name, the box's title, the words. */
  const [box, setBox] = useState<{ id: string; field: string } | null>(null);
  /* CS-16: the row that opened the notepad takes focus back when it closes. */
  const boxOpener = useRef<HTMLElement | null>(null);
  const boxStep = box ? flat.get(box.id)?.step : undefined;
  const ownBox = box ? /^box:(\d+)$/.exec(box.field) : null;
  const boxTitle = box && boxStep ? (ownBox ? boxStep.boxes?.[Number(ownBox[1])]?.title : boxStep.boxTitles?.find((entry) => entry.field === box.field)?.title) : undefined;

  /* The List's own props: read only, with no maker callbacks (`StepTile` passes the same no-ops). */
  const listSteps = raw;
  const groups = view.groups?.length ? view.groups : view.map.groups;
  /* What a session's head says besides its name: the setup count and when it runs, from the build's own record. */
  const headFacts = useMemo(() => {
    const setup: Record<string, number> = {};
    const when: Record<string, string> = {};
    for (const { chat } of sessions) {
      if (chat.setup?.length) setup[chat.key] = chat.setup.length;
      if (chat.runsWhen) when[chat.key] = chat.runsWhen;
    }
    return { setup, when };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [steps, view.groups, view.map.groups]);
  const dividerRows = useMemo(() => dividers(listSteps, groups, headFacts.setup, headFacts.when, "reader"), [listSteps, groups, headFacts]);
  const emptySessions = useMemo(() => {
    const withTiles = new Set(shownGroups(groups).filter((group) => group.stepNumbers.length > 0).map((group) => groupKey(group)));
    return sourceSessions(groups, listSteps, [], {}, headFacts.setup, headFacts.when, "reader").filter((row) => !withTiles.has(row.key));
  }, [groups, listSteps, headFacts]);
  const listResults = useMemo(() => listResultsOf(view), [view]);
  const collapsedKeys = foldedKeys;
  const listParts = partsModel
    ? { parts: partsModel.list.map((entry) => ({ ...entry, view: { ...entry.view, collapsed: foldedParts.has(entry.view.key) } })), withAbove: partsModel.withAbove, onToggle: (key: string) => setFoldedParts((before) => { const next = new Set(before); if (next.has(key)) next.delete(key); else next.add(key); return next; }) }
    : undefined;
  const registry = useMemo<PartRegistry>(() => new Map(), []);
  const sayCopied = useSayCopied();
  const copyStep = (id: string) => {
    const entry = flat.get(id);
    if (!entry) return;
    void view.onCopy(copyTextOf(entry)).then((done) => {
      if (!done) return;
      announce(DONE.copied);
      sayCopied(id);
    });
  };
  /* CS-05: Copy on a piece menu. A step is its own text; a session or a part is its steps' texts one after another, in the order the
     List draws them. */
  const pieceCopy = useMemo(() => {
    const bySession = new Map<string, ReaderStep[]>();
    let current: string | null = null;
    for (const entry of steps) {
      if (entry.chat?.kind === "new") current = entry.chat.key;
      if (current) bySession.set(current, [...(bySession.get(current) ?? []), entry]);
    }
    const textOf = (entries: readonly ReaderStep[]) => entries.map(copyTextOf).join("\n\n");
    return {
      copy: (size: WorkSize, piece: PieceRef) => {
        // LP-10: a file or a prompt that a group is set up in copies as that: the files, and what they need.
        const group = size === "step" ? groupDefinedBy(flat.get(piece.id ?? "")?.step, held.groups) : null;
        if (group) {
          setOpen(null);
          setPart(copyTo(group.id));
          return;
        }
        const entries = size === "step" ? [flat.get(piece.id ?? "")].filter((entry): entry is ReaderStep => Boolean(entry)) : size === "session" ? (bySession.get(piece.key ?? "") ?? []) : (piece.keys ?? []).flatMap((key) => bySession.get(key) ?? []);
        if (entries.length > 0)
          void view.onCopy(textOf(entries)).then((done) => {
            if (!done) return;
            announce(DONE.copied);
            if (size === "step" && piece.id) sayCopied(piece.id);
          });
      },
    };
  }, [steps, flat, view, announce, sayCopied, held.groups, setOpen]);
  const pieceActions = useMemo(() => (view.viewer ? { ...pieceCopy, openSession: (_size: WorkSize, piece: PieceRef) => (piece.key && piece.firstStep ? openWhole(piece.key, piece.firstStep) : undefined) } : pieceCopy), [pieceCopy, view.viewer, openWhole]);
  const builtList = useMemo(() => {
    const out: Record<string, BuiltPiece[]> = {};
    for (const piece of view.built ?? []) out[piece.session ?? ""] = [...(out[piece.session ?? ""] ?? []), { step: piece.entry.step, madeBy: piece.madeBy, session: piece.session, ...(piece.version ? { version: piece.version } : null) }];
    // AG-01: then the agents the session changed.
    for (const piece of view.changed ?? []) out[piece.session ?? ""] = [...(out[piece.session ?? ""] ?? []), piece];
    return out;
  }, [view.built, view.changed]);
  /* ST-04 (CS-02): a click opens the step now, so where Details stands beside the List it follows focus and the resting pointer. A row
     picked in What you need keeps its light: the pointer does not take it. */
  const hover = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(hover.current), []);
  const stepUnder = (target: EventTarget | null) => {
    const card = (target as HTMLElement | null)?.closest?.<HTMLElement>("[data-node-id]");
    return card?.getAttribute("data-node-id") ?? null;
  };
  const follow =
    view.viewer && detailsShown
      ? {
          onFocus: (event: ReactFocusEvent) => {
            const el = event.target as HTMLElement;
            const id = el.getAttribute("data-node-id");
            // Focus the keyboard moved: a press is the click's, and focus given back by a window is already there.
            if (id && id !== selectedId && !shared?.pick && el.matches(":focus-visible")) select(id);
          },
          onMouseOver: (event: ReactMouseEvent) => {
            const id = stepUnder(event.target);
            window.clearTimeout(hover.current);
            if (id && id !== selectedId && !shared?.pick) hover.current = window.setTimeout(() => select(id), HOVER_MS);
          },
          onMouseLeave: () => window.clearTimeout(hover.current),
        }
      : null;
  const listProps: BuildListProps = {
    reader: true,
    // SW-02 P2, TR-02: what each step brought back, inside it, numbered in its group.
    outputs: windowOutputs,
    // TR-09: what an import could not place inside a step, at the end of its session.
    makerUnknown: view.map?.makerUnknown,
    // SW-05: what each session built, below its steps; each session's Setup row, whose names open the session's window.
    built: builtList,
    setupEntries: view.setup,
    // SW-05a Part 4: a setup name opens that item's read-only window; one with none (none today) opens the session's.
    onOpenSetupItem: (key: string, entry: SetupEntry) => {
      sessionOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const own = view.setupItems?.some((item) => item.id === entry.id);
      setPart(own ? refTo({ kind: "node", id: entry.id }) : refTo({ kind: "session", id: key }));
    },
    // ST-04: a click reads the step at every width; Details follows focus and the pointer (`follow`).
    openOnClick: Boolean(view.viewer) || !detailsShown,
    onCopyStep: copyStep,
    outside: (id) => (flat.get(id)?.outside.length ? flat.get(id)?.outside : undefined),
    phone,
    steps: listSteps,
    groups,
    costGroups: undefined,
    dividers: dividerRows,
    emptySessions,
    names,
    suggestions: [],
    intoResult: NO_IDS,
    results: listResults,
    selectedId,
    ringedId: ringed,
    onSelect: select,
    onOpenPrompt: (id: string) => openStep(id),
    onEditTile: (id: string) => openStep(id),
    onOpenSession: (key: string) => {
      sessionOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setPart(refTo({ kind: "session", id: key }));
    },
    loops: { open: openLoops, onToggle: (id: string, show: boolean) => setOpenLoops((before) => new Set(show ? [...before, id] : [...before].filter((one) => one !== id))) },
    onGoTo: (to: string) => {
      if (parseLinkTo(to)) {
        sessionOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        return openGroup(to);
      }
      const target = parseRefTo(to);
      if (target?.kind === "session") landOnHead("session", target.id);
      else if (target?.kind === "node") goToStep(target.id);
    },
    onOpenBox: (id, field) => {
      boxOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setBox({ id, field });
    },
    collapsed: collapsedKeys,
    onToggleCollapsed: (key) => setFolded((before) => { const next = new Set(before); if (next.has(key)) next.delete(key); else next.add(key); return next; }),
    parts: listParts,
    onRename: none,
    onMove: none,
    onRemove: none,
    onAccept: none,
    onDismiss: none,
    onAddPrompt: no,
    onAddAgentPrompt: no,
    onAddAgentTo: none,
  } as BuildListProps;

  return (
    <LinksHeldProvider value={held}>
    <PieceActionsProvider value={pieceActions}>
    <TeamLinesContext.Provider value={{ open: go, names, phone, steps: steps.flatMap((entry) => [entry.step, ...entry.step.children]) }}>
    <div data-testid="build-steps" style={column(16)}>
      {/* Synth 08: the heading is the fact ("3 sessions · 12 steps"), 20/600, with List and Map as pills at its right. */}
      <StepsBar words={view.counts || "The build"} phone={phone} mapAvailable={view.mapAvailable} expandAll={map ? null : expandAll} lens={lens} onLens={setLens} />
      {shared ? <PickLight need={view.need} sessions={sessions} topIds={topIds} announce={announce} /> : null}
      {/* MV-06: `MomentMap`'s bar says how above it, except on a phone, where the bar is its buttons alone. */}
      {map && (phone || !placesSessions(view)) ? <p style={{ ...text(13, 400, t.label), margin: 0 }}>{hint}</p> : null}
      <CostStrip steps={steps.map((entry) => entry.step)} groups={view.groups ?? []} audience="reader" />
      {!map && jumpItems.length >= 3 ? <SessionJump items={jumpItems} current={inView} phone={phone} onJump={(key) => (unfold(key), jumpTo(headOf(key)))} onStep={goToStep} /> : null}
      {map ? (
        <Suspense fallback={<div role="status" style={{ ...text(12, 400, t.text2), padding: "24px 0" }}>Drawing the map…</div>}>
          {placesSessions(view) ? (
            /* MV-06: where Details stands beside the Map a click picks the tile; elsewhere it reads it (BP-07). */
            <MomentMap view={view} phone={phone} onRead={(id) => openStep(id)} onPick={detailsShown ? pickOnMap : undefined} clickReads={!detailsShown} onGo={goPart} />
          ) : (
            <ReaderMap view={view} announce={announce} onRead={(id) => openStep(id)} onPick={pickOnMap} phone={phone} selected={mapSelected} />
          )}
        </Suspense>
      ) : (
        <PartRegistryProvider registry={registry}>
          <GroupLabelsProvider making={view.making}>
            <StepsFullContext.Provider value={stepsFull}>
              {follow ? (
                <div {...follow} style={{ minWidth: 0 }}>
                  <BuildList {...listProps} />
                </div>
              ) : (
                <BuildList {...listProps} />
              )}
            </StepsFullContext.Provider>
          </GroupLabelsProvider>
        </PartRegistryProvider>
      )}
      <Notepad
        open={box !== null && boxStep !== undefined}
        onClose={() => setBox(null)}
        returnFocusTo={boxOpener}
        field={ownBox ? "Text" : (box?.field ?? "")}
        value={box && boxStep ? boxTextOf(boxStep, box.field) : ""}
        title={boxTitle}
        context={boxStep ? [stepHead(boxStep).label.split(" · ").pop(), boxStep.title].filter(Boolean).join(" · ") : undefined}
      />
      <StepWindowKitProvider kit={kit}>
      <MemberCrumbProvider value={trail.crumb}>
      <FullPromptWindow
        steps={raw}
        groups={view.groups ?? []}
        openId={open}
        mode="reader"
        names={names}
        outputs={windowOutputs}
        renderBefore={(step) => {
          const entry = flat.get(step.id);
          return entry && hasBeforeYouSend(entry) ? <BeforeYouSend entry={entry} /> : null;
        }}
        onClose={() => {
          if (trail.back()) return;
          setOpen(null);
          setFromPost(false);
          setBackToStep(null);
        }}
        backTo={open && backToStep && open !== backToStep ? backToGroup : null}
        onNavigate={setOpen}
        onGo={goPart}
        fromPost={fromPost}
        onBackToPost={back}
        onCloseAutoFocus={onCloseAutoFocus}
      />
      <PartWindow
        tree={view.tree}
        steps={raw}
        groups={view.groups ?? []}
        names={names}
        outputs={windowOutputs}
        open={part}
        fromPost={fromPost}
        onBackToPost={back}
        backTo={part && backToStep && parseRefTo(part)?.id !== backToStep ? backToGroup : null}
        place={trail.place}
        onClose={() => {
          if (trail.back()) return;
          setPart(null);
          setFromPost(false);
          setBackToStep(null);
        }}
        onGo={goPart}
        setupItems={view.setupItems}
        built={builtPieces}
        results={view.results}
        onCloseAutoFocus={onCloseAutoFocus}
      />
      {viewing && view.viewer ? (
        <Suspense fallback={null}>
          {viewing.start.kind === "piece" ? (
            <PieceViewers key={viewing.id} source={view.viewer} view={view} viewer={viewing.start.viewer} openId={viewing.id} returnTo={viewing.from} onClose={closeMember} onClosed={viewerClosed} onStep={(id) => void openViewer(id)} />
          ) : (
            <BuildViewers key={viewing.id} source={view.viewer} view={view} start={viewing.start} returnTo={viewing.from} onClose={closeMember} onLeft={() => (trail.clear(), closeViewer())} onClosed={viewerClosed} />
          )}
        </Suspense>
      ) : null}
      </MemberCrumbProvider>
      </StepWindowKitProvider>
    </div>
    </TeamLinesContext.Provider>
    </PieceActionsProvider>
    </LinksHeldProvider>
  );
}

const NO_IDS: ReadonlySet<string> = new Set();
/** How long the pointer rests on a step before Details shows it: passing over one on the way to another changes nothing. */
const HOVER_MS = 120;

/* ── What you need ── */

function NeedGroupBlock({ group, onOpen }: { group: NeedGroup; onOpen: (row: NeedRow) => void }) {
  const [all, setAll] = useState(false);
  const shown = all ? group.rows : group.rows.slice(0, NEED_ROWS);
  const more = group.rows.length - shown.length;
  return (
    <section aria-label={group.label} style={needGroupFrame(false)}>
      <p style={needGroupHead}>{group.label}</p>
      <div style={column(4)}>
        {shown.map((row, index) => {
          const line = needLine(row);
          /* BP-05 Part 2: the name over its line, never a label and value pair. */
          const words = (
            <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0, flexGrow: 1, textAlign: "left" }}>
              <span style={{ ...text(14, 600, t.text), lineHeight: "18px", overflowWrap: "anywhere" }}><NeedName row={row} /></span>
              {line ? <span style={{ ...text(13, 400, t.label), lineHeight: "18px", overflowWrap: "anywhere" }}>{line}</span> : null}
              {row.extra ? <span data-testid="need-extra" style={{ ...text(13, 400, t.label), lineHeight: "18px", overflowWrap: "anywhere" }}>{row.extra}</span> : null}
            </span>
          );
          const frame: CSSProperties = { display: "flex", alignItems: "center", gap: 12, width: "100%", minWidth: 0, minHeight: 44, padding: "6px 0", boxSizing: "border-box" };
          return (
            <div key={`${row.title}:${index}`} id={row.id ? needDomId(row.id) : undefined} data-testid="need-row">
              {row.id ? (
                <button type="button" onClick={() => onOpen(row)} style={{ ...bareButton, ...frame, cursor: "pointer" }}>
                  {words}
                  <span aria-hidden="true" style={{ color: t.label, display: "inline-flex", flexShrink: 0 }}>
                    <Glyph name="chev" size={16} />
                  </span>
                </button>
              ) : (
                <div style={frame}>{words}</div>
              )}
            </div>
          );
        })}
      </div>
      {more > 0 ? (
        <button type="button" onClick={() => setAll(true)} style={{ ...bareButton, ...text(13, 500, t.text), alignSelf: "flex-start", padding: "8px 0 0", textDecoration: "underline", textUnderlineOffset: 3, textDecorationColor: t.line }}>
          Show {more} more
        </button>
      ) : null}
    </section>
  );
}

/** Details: the build's stated facts as rows, under the other groups. Nothing when none is stated. Also drawn where the page has no steps. */
export function DetailsGroup({ details, ruled = false }: { details: readonly { label: string; value: string }[]; ruled?: boolean }) {
  const stated = details.filter((row) => row.value !== MISSING);
  if (stated.length === 0) return null;
  return (
    <section aria-label="Details" style={needGroupFrame(!ruled)}>
      <p style={{ ...needGroupHead, paddingBottom: 4 }}>Details</p>
      {stated.map((row, index) => (
        <Row key={row.label} label={row.label} value={row.value} height={40} style={index === stated.length - 1 ? { borderBottom: 0 } : undefined} />
      ))}
    </section>
  );
}

/** BP-05: a group's head in What you need, its count and noun ("6 harnesses") or its name, 13/500 `--text2`, 12 under it. */
const needGroupHead: CSSProperties = { ...text(13, 500, t.text2), lineHeight: "16px", margin: 0, paddingBottom: 12 };
/** BP-05: every group after the first sits under a `--control` hairline. */
const needGroupFrame = (first: boolean): CSSProperties => ({ ...column(0), ...(first ? {} : { borderTop: `1px solid ${t.control}`, paddingTop: 16 }) });

/** BP-05 Part 2: one row: the tile, the name 14/600 over one 13 `--label` line, and Download for a file that has one.
    BP-06 Part 2: a row with steps is a button that picks it (`aria-pressed`); pressed again, it lets go. Lit, it takes the pick's
    ground, padded so the light never touches its tile. */
function ListRow({ row }: { row: NeedRow }) {
  const file = row.kind === "file";
  const shared = useSharedSelection();
  const key = needKey(row);
  const lit = rowLit(shared, key, row.ids);
  const pickable = Boolean(shared && row.ids && row.ids.length > 0);
  const line = needLine(row);
  const body = (
    <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0, flexGrow: 1, textAlign: "left" }}>
      <span style={{ ...text(14, 600, t.text), lineHeight: "18px", overflowWrap: "anywhere" }}><NeedName row={row} /></span>
      {/* CA-04 P5: a tool connected by MCP says how ("MCP server · Remote · ..."); for a tool it is the line. */}
      {line ? <span data-testid={row.kind === "tool" && row.extra ? "need-extra" : undefined} style={{ ...text(13, 400, t.label), lineHeight: "18px", overflowWrap: "anywhere" }}>{line}</span> : null}
    </span>
  );
  const frame: CSSProperties = { display: "flex", alignItems: "center", gap: 12, minWidth: 0, color: "inherit", textDecoration: "none" };
  const pickFrame: CSSProperties = { ...frame, flexGrow: 1, padding: PICK_ROW_PAD, margin: -PICK_ROW_PAD, borderRadius: PICK_ROW_RADIUS, ...(lit ? PICK_ROW_LIT : null) };
  return (
    <div id={row.pieceId ? needDomId(row.pieceId) : undefined} data-testid="need-row" data-lit={lit || undefined} style={frame}>
      {pickable ? (
        <button type="button" aria-pressed={shared?.pick === key} onClick={() => shared?.setPick(shared.pick === key ? null : key)} style={{ ...bareButton, ...pickFrame, cursor: "pointer" }}>
          <NeedIcon row={row} />
          {body}
        </button>
      ) : row.kind === "workflow" && row.pieceId ? (
        /* TR-07: a workflow's row goes to its piece. */
        <Link to={{ hash: pieceHash({ kind: "node", id: row.pieceId }) }} style={pickFrame}>
          <NeedIcon row={row} />
          {body}
        </Link>
      ) : file && row.steps?.length ? (
        /* UX-03 P3: with nothing to pick into, a file's row still goes to its step. */
        <Link to={{ hash: pieceHash({ kind: "node", id: row.steps[0].id }) }} style={pickFrame}>
          <NeedIcon row={row} />
          {body}
        </Link>
      ) : (
        <span style={pickFrame}>
          <NeedIcon row={row} />
          {body}
        </span>
      )}
      {file && row.download ? (
        <Button variant="secondary" size={28} href={row.download} aria-label={`Download ${row.title}`} {...{ download: row.title }}>
          Download
        </Button>
      ) : null}
    </div>
  );
}

/**
 * UX-03 follow-up P16, regrouped by BP-05: What you need. The heading flush with the column, then one group per kind
 * (harnesses, models, tools, files), each headed by its count, then the other groups and Details, each under a hairline.
 */
export function NeedPanel({ view, onOpenOther, details = [] }: NeedPanelProps) {
  const listed = view.need.filter((group) => group.key === "tools" || group.key === "files");
  const rest = view.need.filter((group) => group.key !== "tools" && group.key !== "files");
  const groups = needKinds(listed.flatMap((group) => group.rows));
  const noteUnder = noteGroupOf(groups);
  const hasTime = view.need.some((group) => group.key === "time");
  const stated = details.filter((row) => row.value !== MISSING && row.label !== "Made with" && !(hasTime && row.label === "First result"));
  const notes = listed.flatMap((group) => (group.note ? [group.note] : []));
  return (
    <div data-testid="build-need" style={column(16)}>
      {/* BP-05 Part 1: flush with the column's text, so not `SectionHead`, which pads 16. */}
      <h2 style={{ margin: 0, fontFamily: FIGTREE, fontSize: 20, fontWeight: 600, lineHeight: "24px", color: t.text }}>What you need</h2>
      {groups.length > 0 ? (
        <div data-testid="need-list" style={column(16)}>
          {groups.map((group, index) => (
            <section key={group.key} aria-label={group.name} data-testid="need-kind" style={needGroupFrame(index === 0)}>
              <p style={needGroupHead}>{group.name}</p>
              <div style={column(12)}>
                {group.rows.map((row, i) => (
                  <Fragment key={`${row.kind}:${row.title}:${i}`}>
                    <ListRow row={row} />
                    <NeedToUse row={row} />
                  </Fragment>
                ))}
              </div>
              {group.key === noteUnder
                ? notes.map((note) => (
                    <p key={note.title} data-testid="need-note" style={{ ...text(13, 400, t.text2), lineHeight: "20px", margin: 0, paddingTop: 12 }}>
                      <span style={{ fontWeight: 500, color: t.text }}>{note.title}</span> {note.line}
                    </p>
                  ))
                : null}
            </section>
          ))}
        </div>
      ) : null}
      {rest.map((group) => (
        <NeedGroupBlock key={group.key} group={group} onOpen={(row) => row.id && onOpenOther(row.id)} />
      ))}
      <DetailsGroup details={stated} ruled={groups.length > 0 || rest.length > 0} />
    </div>
  );
}
