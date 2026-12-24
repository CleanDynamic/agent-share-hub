/* CA-14 P2, P3, P4 — a session's head, and the rows that belong to a session.

   One line on a computer, left to right: a collapse arrow, the app's mark, "Session 1 · Claude", the maker's title, the
   tile count (only while the session is folded), the date, then at the right a drag handle and a ⋯ menu. On a phone the
   title and the date wrap under the app's mark; nothing is squeezed. The colour button is gone from the head: "Colour…" is
   in the ⋯ menu, and a session that has a colour still shows it, as CA-06 drew it.

   The head writes nothing. Its callbacks (`ops`) are the maker's; a reader's build page draws its own head. */

import { countsWords } from "@/lib/build/stepAndOutputCounts";
import { usePieceCountsLine } from "@/components/social/pieceCounts";
import { HelpRequestLine } from "@/components/build/HelpRequestLine";
import { useLinksHeld } from "@/components/build/DefinedLinks";
import { LINK_MAKING_COPY } from "./linkMakingCopy";
import { MENU_RULE } from "./MenuRow";
import { useRemovedKeysLine } from "./removedKeys";
import { FindHit } from "@/components/build/FindHit";
import { useAnnounce } from "./BuildAnnouncer";
import { useItemRing } from "./buildFocus";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { MoreHorizontal, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { ColourButton } from "@/components/brand/ColourButton";
import { refTo } from "@/lib/build/thread";
import { MemberLabel } from "./groupLabels";
import { Glyph } from "@/components/brand/Glyph";
import { IconButton } from "@/components/brand/IconButton";
import { SESSION_TITLE_MAX } from "@/lib/build/making";
import { MENU_COPY, REASONS, moveReason } from "@/lib/build/componentMenus";
import { ring } from "@/lib/theme/controls";
import { NO_SHRINK, TITLE_LINE, fullText } from "@/lib/theme/truncate";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";

import { MenuContent, MenuSubContent } from "./ComposeMenu";
import { TextButton } from "./composeControls";
import { DragHandle, useNestSession, useNestSessionDrag } from "./listNest";
import { ImportingTag } from "./ImportingPieces";
import { ToolMark } from "./refinedPieces";
import type { RouteStop } from "@/lib/build/route";
import { SessionTools } from "./RouteLine";
import { ModelMark } from "@/components/brand/ModelMark";
import { markFor } from "@/lib/models/marks";
import { menuItem, menuSurface, text, tnum } from "./refinedStyles";
import { SESSION_META, SESSION_NAME, SESSION_ROW_FACTS, SESSION_ROW_LINES, SESSION_ROW_MARK, SESSION_ROW_TITLE, sessionRowStyle, textLinkBox } from "./tileRecipes";
import { NO_APP, type SourceSession } from "./sourcesModel";
import { ToolPicker } from "./ToolPicker";
import { PICKER_JOBS } from "./toolPickerModel";
import { RemoveRow, useReason } from "./removePieces";
import { useBuildSelectionContext } from "./useBuildSelection";
import { useCrossfade } from "./buildMotion";
import { size, space } from "@/lib/theme/space";
import { iconButtonSide } from "./modalRecipes";

import { DM_MONO, textStep } from "@/lib/theme/type";
import { FAST, STANDARD, prefersReducedMotion } from "@/lib/theme/motion";
import { EMPTY } from "@/lib/copy/copy";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { PLACEMENT_COPY, SETUP_ROW_NAMES, type SetupEntry } from "@/lib/build/placement";
import { TeammateOf } from "./RouteLine";
import { DotLine } from "./refinedPieces";
import { BuildsLink } from "@/components/build/BuildsLink";
import { harnessHref } from "@/lib/build/buildsLinks";
export const SESSION_HEAD_COPY = {
  titlePlaceholder: "Add a title",
  noTiles: EMPTY.steps,
  /** SV-05 P3: an import that wrote fewer tiles than its session has prompts. */
  imported: (have: number, of: number) => `${have} of ${of} prompts imported`,
  retry: "Retry",
  /** F48: a session with no harness: a button that opens the harness choice. */
  chooseHarness: "Choose harness",
  moveUp: "Move up",
  moveDown: "Move down",
  edit: "Edit session…",
  colour: "Colour…",
  mergeUp: "Merge with the session above",
  moveToPart: "Move to part…",
  sameStage: "Same stage as the session above",
  /** TR-01: steps and outputs are counted apart, "3 steps · 7 outputs"; no outputs, no second count. */
  count: (n: number, outputs = 0) => countsWords({ steps: n, outputs }),
  typedPast: (n: number) => `${n}/${SESSION_TITLE_MAX}`,
} as const;

/** The title's count shows only while typing past this many characters. */
export const TITLE_COUNT_FROM = 60;

/** What the maker can do to a session. Absent: a head with no maker controls. */
export interface SessionOps {
  onTitle: (key: string, title: string) => void;
  onMove: (key: string, by: -1 | 1) => void;
  onRemove: (key: string) => void;
  /** "Merge with the session above", for any session but the first. Absent: no menu item. */
  onMergeUp?: (key: string) => void;
  /** CA-17 P2: put the session in another part (at its end). Absent: no menu item. */
  onMoveToPart?: (key: string, workstream: string) => void;
  /** CA-17 P2: share the stage of the session above, or stop. Absent: no menu item. */
  onWithAbove?: (key: string, on: boolean) => void;
  /** SV-05 P3: import a short session's missing prompts again. Absent: no Retry. */
  onRetryImport?: (key: string) => void;
}

/** CA-17 P2: what a session's head knows about the build's parts. Absent with one part. */
export interface SessionPartInfo {
  /** The other parts, as "Part B · Support agent". */
  moveTo: readonly { key: string; label: string }[];
  /** The first session of its part has no session above to share a stage with. */
  firstInPart: boolean;
  withAbove: boolean;
}

export interface SessionHeadProps {
  session: SourceSession;
  /** SV-05 P1: how many figures the build's largest session number has: every head's number slot is that wide. */
  numberDigits?: number;
  phone: boolean;
  /** How many tiles the session holds. */
  tiles: number;
  /** RT-08: the tools its steps used, drawn after its harness. */
  tools?: readonly RouteStop[];
  /** TR-01: how many outputs its steps made, counted apart from its steps. */
  outputs?: number;
  collapsed: boolean;
  /** The id of the element that holds the tiles, for `aria-controls`. */
  controls: string;
  onToggle: () => void;
  first: boolean;
  last: boolean;
  /** CA-21 P1: whether Move up or Move down can move it (only the very first and last place in the build say no). Absent: by `first` and `last`. */
  canMove?: (by: -1 | 1) => boolean;
  ops?: SessionOps;
  /** CS-05: a reader's piece menu, where the maker has the ··· of their own. */
  readerMenu?: ReactNode;
  /** CS-13b: a piece's own control ("Hide steps"), just before the menu. */
  readerExtra?: ReactNode;
  /** CS-16: on the build page the session's name opens its window (read only), in the form the width gives a window. */
  onOpenWindow?: () => void;
  onOpenSetup?: (key: string) => void;
  /** SW-05 Part 1: the session's Setup row is drawn under its facts line (`SetupRow`); the head then has no "Setup 2" of its own. */
  setupEntries?: readonly SetupEntry[];
  onPickApp?: (key: string, tool: string | null) => void;
  /** Opens the colour picker for the session, anchored to the element. Absent: no colour. */
  onColour?: (anchor: HTMLElement) => void;
  /** CA-18: opens the session's own window, to change it: a double click on the head, and "Edit session…" in its menu. Absent: neither. */
  onEdit?: () => void;
  inBuild?: readonly string[];
  /** Whether the session can be moved, titled and so on: not an old build's unsaved run of typed prompts. */
  editable: boolean;
  /** CA-17 P2: with two or more parts. */
  part?: SessionPartInfo;
  /** CA-24 P4: the session is being imported and it is taking long: an "Importing" tag after the app name. */
  importing?: boolean;
}

/** "Session 1 · Claude": the head's name, and the group's accessible name. */
/** SV-05 P1: the number's slot: as wide as `digits` figures, so "9" becoming "10" leaves the words beside it where they are. */
export const numberSlot = (digits: number) => ({ display: "inline-block", minWidth: `${Math.max(1, digits)}ch`, fontVariantNumeric: "tabular-nums" as const });

export const headName = (session: Pick<SourceSession, "number" | "tool">): string => `Session ${session.number} · ${session.tool}`;

/** A session's title as an inline field: saved on blur and on Enter, Esc puts it back. */
function TitleField({ session, phone, onSave }: { session: SourceSession; phone: boolean; onSave: (title: string) => void }) {
  const saved = session.title ?? "";
  const [draft, setDraft] = useState(saved);
  const [editing, setEditing] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const announce = useAnnounce();
  /* UX-02 P4: drawn as the app's text field at rest, so it reads as one: `--field` (the global field rule paints its own fill with
     !important, which only an !important inline value outranks), a 1px `--well-border` and the control radius, the same on hover;
     the global field rule's focus ring, at once. */
  /* F50, F66: with no title and no focus, quiet words: no border, no fill, as wide as the words; a click or keyboard focus
     makes it the field, 32 high. */
  const quiet = !editing && draft === "";
  const setField = (element: HTMLInputElement | null) => {
    field.current = element;
    element?.style.setProperty("background-color", quiet ? "transparent" : t.field, "important");
  };
  useEffect(() => {
    if (!editing) setDraft(saved);
  }, [saved, editing]);
  /** Esc asks for the old title back; the blur it causes then keeps nothing. */
  const cancelled = useRef(false);
  const finish = () => {
    setEditing(false);
    if (cancelled.current) {
      cancelled.current = false;
      setDraft(saved);
      return;
    }
    const next = draft.trim().slice(0, SESSION_TITLE_MAX);
    setDraft(next);
    if (next !== saved) onSave(next);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      field.current?.blur();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cancelled.current = true;
      field.current?.blur();
    }
  };
  const past = editing && draft.length > TITLE_COUNT_FROM;
  useEffect(() => {
    if (past) announce(SESSION_HEAD_COPY.typedPast(draft.length));
  }, [past, draft.length, announce]);
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0, flex: quiet ? "0 1 auto" : phone ? "1 1 0" : "1 1 120px" }}>
      <input
        ref={setField}
        type="text"
        data-testid="session-title"
        aria-label={`Title of Session ${session.number}`}
        placeholder={SESSION_HEAD_COPY.titlePlaceholder}
        value={draft}
        title={draft || undefined}
        maxLength={SESSION_TITLE_MAX}
        size={quiet ? SESSION_HEAD_COPY.titlePlaceholder.length : undefined}
        data-quiet={quiet ? "true" : undefined}
        autoComplete="off"
        onFocus={() => setEditing(true)}
        onBlur={finish}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        style={{
          flex: "1 1 auto",
          minWidth: 0,
          // F50: 32 high once it is a field (36 on a phone, as before).
          height: phone ? 36 : 32,
          boxSizing: "border-box",
          border: `1px solid ${quiet ? "transparent" : t.wellBorder}`,
          borderRadius: r.control,
          padding: "0 6px",
          margin: "0 -6px",
          ...(quiet ? { flex: "0 0 auto", width: "auto", fieldSizing: "content", cursor: "text" } : null),
          textOverflow: "ellipsis",
          userSelect: "text",
          ...text(textStep.section, 400, t.text),
          /* Prompt 23: on a phone the title is Text 2, at 16 so iOS does not zoom into the field. */
          ...(phone ? { fontSize: 16, color: t.text2 } : null),
        }}
      />
      {past ? (
        <span style={{ ...text(textStep.meta, 400, t.label), ...tnum, flexShrink: 0 }}>
          {SESSION_HEAD_COPY.typedPast(draft.length)}
        </span>
      ) : null}
    </span>
  );
}

/** Prompt 23: a session's date on a phone, mono 13 Text 3. */
const PHONE_DATE = { fontFamily: DM_MONO, fontSize: 13, color: t.label } as const;

/** The tile count and the date, in the head's quiet words. */
/** CA-15b: the session line's facts, 12.5 `--label`. */
const quiet = (colour: string) => ({ ...SESSION_META, color: colour, ...tnum, whiteSpace: "nowrap" as const, flexShrink: 0 });

export function SessionHead({ session, tools, phone, tiles, outputs = 0, collapsed, controls, onToggle, first, last, canMove, ops, readerMenu, readerExtra, onOpenWindow, onOpenSetup, setupEntries, onPickApp, onColour, onEdit, inBuild = [], editable, part, importing = false, numberDigits = 1 }: SessionHeadProps) {
  /* CA-22 P4: the folded head's count crossfades when a tile joins or leaves. */
  const countRef = useCrossfade<HTMLSpanElement>(tiles);
  const conversation = usePieceCountsLine("session", session.key);
  const keysRemoved = useRemovedKeysLine(session.key);
  /* SV-05 P1: a number that changes where it stands crossfades, old over new; its slot is as wide as the build's widest number. */
  const numberRef = useCrossfade<HTMLSpanElement>(session.number, undefined, true);
  const drop = useNestSession(session.key);
  const drag = useNestSessionDrag(session.key);
  const head = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const itemRing = useItemRing();
  const maker = Boolean(ops) && editable;
  /* CA-20 P3: chosen with others (Cmd, Ctrl or Shift click on the head), it is drawn as selected is. */
  const selection = useBuildSelectionContext();
  /* LP-06: what a session's menu can say of the ones beside it. */
  const { edits, build: whole } = useLinksHeld();
  const ask = edits?.ask;
  const alone = (whole?.groups ?? []).filter((group) => !group.implicit).length < 2;
  const picked = Boolean(selection?.isPicked("session", session.key)) && editable;
  const handleShown = phone || hovered || focused || drag.held;
  const setRefs = (element: HTMLDivElement | null) => {
    head.current = element;
    drop.setRef(element);
    drag.setRef(element);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!maker || !event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
    if (event.target instanceof HTMLInputElement && event.target.getAttribute("data-testid") !== "session-title") return;
    event.preventDefault();
    const by = event.key === "ArrowUp" ? -1 : 1;
    if (canMove ? !canMove(by) : (by === -1 && first) || (by === 1 && last)) return;
    ops?.onMove(session.key, by);
  };

  const app = (
    <span style={{ display: "inline-flex", alignItems: "baseline", gap: 6, ...NO_SHRINK, ...SESSION_META }}>
      <span style={{ whiteSpace: "nowrap", ...SESSION_NAME }}>
        Session{" "}
        <span ref={numberRef} data-testid="session-number" style={numberSlot(numberDigits)}>
          {session.number}
        </span>{" "}
        ·
      </span>
      {session.tool === NO_APP && onPickApp && maker ? (
        <ToolPicker small label={`Pick a harness for session ${session.number}`} placeholder={SESSION_HEAD_COPY.chooseHarness} value={null} onChange={(tool) => onPickApp(session.key, tool)} inBuild={inBuild} allowNone={false} phone={phone} jobs={PICKER_JOBS.session} />
      ) : (
        <span style={{ whiteSpace: "nowrap", ...(session.tool === NO_APP ? { color: t.text2 } : null) }}><FindHit text={session.tool} /></span>
      )}
    </span>
  );

  /* CN-03 H16: on the build page the harness's name opens Builds filtered by it. A link cannot sit inside the button that opens the
     session's window, so the button holds "Session n ·" (named in full for a screen reader) and the harness is its neighbour. */
  const harnessLinked = Boolean(onOpenWindow) && session.tool !== NO_APP && Boolean(harnessHref(session.tool));
  /* CS-16: a reader opens the session's window from its name; the visible words stay its name. */
  const named = onOpenWindow && harnessLinked ? (
    <span style={{ display: "inline-flex", alignItems: "center", minHeight: 30 }}>
      <span style={{ display: "inline-flex", alignItems: "baseline", gap: 6, ...NO_SHRINK, ...SESSION_META }}>
        <button
          type="button"
          data-testid="session-open"
          aria-haspopup="dialog"
          aria-label={`Session ${session.number} · ${session.tool}`}
          onClick={(event) => {
            event.stopPropagation();
            onOpenWindow();
          }}
          style={{ background: "none", border: 0, padding: 0, margin: 0, font: "inherit", color: "inherit", textAlign: "inherit", cursor: "pointer", borderRadius: 4, whiteSpace: "nowrap", ...SESSION_NAME }}
        >
          Session{" "}
          <span ref={numberRef} data-testid="session-number" style={numberSlot(numberDigits)}>
            {session.number}
          </span>{" "}
          ·
        </button>
        <span style={{ whiteSpace: "nowrap" }}>
          <BuildsLink kind="harness" name={session.tool} testId="session-harness">
            <FindHit text={session.tool} />
          </BuildsLink>
        </span>
      </span>
    </span>
  ) : onOpenWindow ? (
    <button
      type="button"
      data-testid="session-open"
      aria-haspopup="dialog"
      onClick={(event) => {
        event.stopPropagation();
        onOpenWindow();
      }}
      style={{ background: "none", border: 0, padding: 0, margin: 0, font: "inherit", color: "inherit", textAlign: "inherit", cursor: "pointer", minHeight: 30, display: "inline-flex", alignItems: "center", borderRadius: 4 }}
    >
      {app}
    </button>
  ) : app;

  /** The title, the count while folded, the date, Setup and the colour: after the name on a computer, on a line of their own under the app's mark on a phone. */
  const metaRow = (
    <>
      {maker ? (
          <TitleField session={session} phone={phone} onSave={(title) => ops?.onTitle(session.key, title)} />
        ) : session.title ? (
          <span data-testid="session-title-text" {...fullText(session.title)} style={{ ...text(textStep.body, 400, phone ? t.text2 : t.text), ...TITLE_LINE, flex: "1 1 120px" }}>
            <FindHit text={session.title} />
          </span>
        ) : (
          <span style={{ flex: "1 1 0", minWidth: 0 }} />
        )}
        {collapsed ? (
          <span ref={countRef} data-testid="session-count" style={quiet(t.text2)}>
            {SESSION_HEAD_COPY.count(tiles, outputs)}
          </span>
        ) : null}
        {/* CS-07: the session's own conversation, "3 comments · 1 suggestion"; nothing at zero. */}
        {conversation ? (
          <span data-testid="session-conversation" style={quiet(t.text2)}>
            {conversation}
          </span>
        ) : null}
        {/* CM-04: a request for help attaches this session: the line, linked to the post with its state. */}
        <HelpRequestLine size="session" id={session.key} />
        {/* CS-12: the connector took keys out of this session's import. */}
        {keysRemoved ? (
          <span data-testid="session-keys-removed" style={quiet(t.text2)}>
            {keysRemoved}
          </span>
        ) : null}
        {/* F50: the date at the right, at least 12 from what stands before it (the row's 8 and 4 more). */}
        {session.date ? <span data-testid="session-date" style={{ ...quiet(t.label), marginLeft: "auto", paddingLeft: 4, ...(phone ? PHONE_DATE : null) }}>{session.date}</span> : null}
        {session.imported ? <span data-testid="session-imported" style={quiet(t.text2)}>{SESSION_HEAD_COPY.imported(session.imported.have, session.imported.of)}</span> : null}
        {session.imported && maker && ops?.onRetryImport ? (
          <TextButton target={phone} style={{ ...text(textStep.meta, 500, t.text2), flexShrink: 0 }} aria-label={`Retry importing Session ${session.number}`} onClick={() => ops.onRetryImport?.(session.key)}>
            {SESSION_HEAD_COPY.retry}
          </TextButton>
        ) : null}
        {session.setupCount && onOpenSetup && !setupEntries?.length ? (
          <TextButton target={phone} style={{ ...textLinkBox(phone), ...text(textStep.meta, 500, t.text2), flexShrink: 0 }} aria-label={`Setup of session ${session.number}: ${session.setupCount}`} onClick={() => onOpenSetup(session.key)}>
            {`Setup ${session.setupCount}`}
          </TextButton>
        ) : null}
        {/* CA-19 P5: a member of a named group says so, just before the session's menu. */}
        <MemberLabel to={refTo({ kind: "session", id: session.key })} />
        <TeammateOf session={session.key} />
        {session.colour && onColour && editable ? (
          <ColourButton what={`Session ${session.number}`} colour={session.colour} size={phone ? 30 : 22} onPick={(anchor) => onColour(anchor)} />
        ) : null}
    </>
  );

  /* BP-03 (BP README Decision 3): on the build page a session is one row, folded or open: the harness's mark large, three lines
     (the name, which opens the session's window, then its harness; the title; the model, date, count and conversation), then
     Setup, the builder, the piece menu and the chevron. A click on the row's own space folds or opens it. On a phone the piece
     menu waits while the row is folded, so the lines have room. */
  if (onOpenWindow) {
    const open = !collapsed;
    const model = session.date && session.detail.endsWith(session.date) ? session.detail.slice(0, -session.date.length).replace(/ · $/, "") : session.detail;
    const facts: { id: string; words: string }[] = [
      { id: "session-model", words: model },
      { id: "session-date", words: session.date ?? "" },
      { id: "session-count", words: SESSION_HEAD_COPY.count(tiles, outputs) },
      { id: "session-conversation", words: conversation ?? "" },
      { id: "session-keys-removed", words: keysRemoved ?? "" },
      { id: "session-imported", words: session.imported ? SESSION_HEAD_COPY.imported(session.imported.have, session.imported.of) : "" },
    ].filter((fact) => fact.words);
    const mark = phone ? SESSION_ROW_MARK.phone : SESSION_ROW_MARK.desktop;
    return (
      <div
        ref={head}
        role="group"
        aria-label={headName(session)}
        data-testid="session-head"
        data-reader-row=""
        tabIndex={-1}
        data-collapsed={collapsed ? "true" : undefined}
        onFocus={itemRing.bind.onFocus}
        onBlur={itemRing.bind.onBlur}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("button, a, input, [role=menuitem]")) return;
          onToggle();
        }}
        onKeyDown={(event) => {
          // The row takes focus when an address lands on it: Enter or Space there folds or opens it, as a click does.
          if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
          event.preventDefault();
          onToggle();
        }}
        style={{ ...sessionRowStyle(phone), position: "relative", outline: "none", ...itemRing.ring, userSelect: "none" }}
      >
        <span aria-hidden="true" data-testid="session-mark" style={{ width: mark, height: mark, flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", color: t.label }}>
          {session.tool !== NO_APP && markFor({ tool: session.tool }) ? <ModelMark tool={session.tool} size={mark} /> : <Glyph name="layers" size={size.icon} />}
        </span>
        <span style={SESSION_ROW_LINES}>
          {tools?.length ? <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: space[3], minWidth: 0 }}>{named}<SessionTools tools={tools} /></span> : named}
          {session.title ? (
            <span data-testid="session-title-text" {...fullText(session.title)} style={SESSION_ROW_TITLE}>
              <FindHit text={session.title} />
            </span>
          ) : null}
          {facts.length > 0 ? (
            <span data-testid="session-facts" style={SESSION_ROW_FACTS}>
              {facts.map((fact, at) => (
                <span key={fact.id}>
                  {at > 0 ? " · " : null}
                  <span data-testid={fact.id} {...(fact.id === "session-count" ? { ref: countRef } : null)}>
                    {/* CN-03 H16: the model's name opens Builds filtered by it. */}
                    {fact.id === "session-model" ? <BuildsLink kind="model" name={fact.words} testId="session-model-link">{fact.words}</BuildsLink> : fact.words}
                  </span>
                </span>
              ))}
            </span>
          ) : null}
        </span>
        {session.setupCount && onOpenSetup && !setupEntries?.length ? (
          <TextButton target={phone} style={{ ...textLinkBox(phone), ...text(textStep.meta, 500, t.text2), flexShrink: 0 }} aria-label={`Setup of session ${session.number}: ${session.setupCount}`} onClick={() => onOpenSetup(session.key)}>
            {`Setup ${session.setupCount}`}
          </TextButton>
        ) : null}
        {readerExtra}
        <MemberLabel to={refTo({ kind: "session", id: session.key })} />
        <TeammateOf session={session.key} />
        {phone && collapsed ? null : readerMenu}
        <IconButton
          style={{ ...iconButtonSide(phone), transform: open ? "rotate(180deg)" : "none", transition: prefersReducedMotion() ? "none" : `transform ${FAST}ms ${STANDARD}` }}
          icon={ChevronRight}
          glyph="chevd"
          boxed={false}
          size={30}
          data-hit=""
          label={`${open ? "Collapse" : "Expand"} Session ${session.number}`}
          aria-expanded={open}
          aria-controls={controls}
          onClick={onToggle}
        />
      </div>
    );
  }

  return (
    <>
      <div
        ref={setRefs}
        role="group"
        aria-label={headName(session)}
        data-testid="session-head"
        tabIndex={-1}
        data-takes={drop.takes ? "true" : undefined}
        data-collapsed={collapsed ? "true" : undefined}
        data-selected={picked ? "true" : undefined}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={(event) => {
          setFocused(true);
          itemRing.bind.onFocus(event);
        }}
        onBlur={(event) => {
          itemRing.bind.onBlur(event);
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
        }}
        onKeyDown={onKeyDown}
        onMouseDownCapture={(event) => {
          // Cmd, Ctrl or Shift on the head chooses it: the title field must not take the focus.
          if ((event.metaKey || event.ctrlKey || event.shiftKey) && editable) event.preventDefault();
        }}
        onClick={(event) => {
          if (!editable || !selection) return;
          const plain = !(event.metaKey || event.ctrlKey || event.shiftKey);
          // A button, a link or a field keeps its own click unless a key is held.
          if (plain && (event.target as HTMLElement).closest("button, input, a, [role=menuitem]")) return;
          selection.clickHead(session.key, event);
        }}
        style={{
          position: "relative",
          outline: "none",
          ...itemRing.ring,
          // SV-07 P6: a head is a label and its controls: clicking or dragging across it selects nothing (its title field still can).
          userSelect: "none",
          display: "flex",
          flexWrap: phone ? "wrap" : "nowrap",
          alignItems: "center",
          columnGap: 8,
          rowGap: 4,
          minHeight: 44,
          minWidth: 0,
          ...(drop.takes ? { background: t.selectedFill, boxShadow: `inset 0 0 0 1px ${t.text2}`, borderRadius: 6 } : null),
          ...(picked ? { background: t.selectedFill, boxShadow: `inset 0 0 0 1px ${t.selectedEdge}`, borderRadius: 6 } : null),
          ...(drag.held ? { filter: t.dimFilter } : null),
        }}
      >
        {drop.overForSession ? <span data-testid="session-drop-line" aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: -6, height: 2, background: t.text2 }} /> : null}
        <IconButton style={phone ? { ...iconButtonSide(phone), transform: collapsed ? "rotate(-90deg)" : "none", transition: prefersReducedMotion() ? "none" : `transform ${FAST}ms ${STANDARD}` } : iconButtonSide(phone)}
          icon={ChevronRight}
          glyph={phone ? "chevd" : collapsed ? "chev" : "chevd"}
          boxed={false}
          size={30}
          data-hit=""
          label={`${collapsed ? "Expand" : "Collapse"} Session ${session.number}`}
          aria-expanded={!collapsed}
          aria-controls={controls}
          onClick={onToggle}
        />
        {/* Prompt 23: no tool or harness mark beside a session on a phone; its harness stays as plain text. */}
        {phone ? null : session.tool === NO_APP ? (
          <span aria-hidden="true" style={{ display: "inline-flex", width: 20, height: 20, alignItems: "center", justifyContent: "center", color: t.label, flexShrink: 0 }}>
            <Glyph name="layers" size={size.icon} />
          </span>
        ) : (
          <ToolMark tool={session.tool} size={20} />
        )}
        {named}
        <SessionTools tools={tools} />
        {importing ? <ImportingTag /> : null}
        {phone ? <div data-testid="session-head-meta" style={{ order: 3, flex: "1 1 100%", display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 8, rowGap: 4, minWidth: 0, paddingLeft: 40 }}>{metaRow}</div> : metaRow}
        {maker ? (
          // F50: with a date, the date takes the free room (its own auto margin), so the controls follow it at the right.
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4, flexShrink: 0, marginLeft: session.date && !phone ? undefined : "auto", order: phone ? 2 : undefined }}>
            <span style={{ visibility: handleShown ? "visible" : "hidden", display: "inline-flex" }}>
              <DragHandle label={`Move Session ${session.number}`} nest={drag} testId="session-drag-handle" />
            </span>
            <Menu.Root>
              <Menu.Trigger asChild>
                <IconButton style={iconButtonSide(phone)} icon={MoreHorizontal} glyph="more" boxed={false} data-hit="" label={`Session ${session.number} options`} size={30} />
              </Menu.Trigger>
              <Menu.Portal>
                <MenuContent align="end" sideOffset={4} style={menuSurface()}>
                  {ask ? (
                    <>
                      <Row phone={phone} disabled={alone} reason={REASONS.oneSession} onSelect={() => ask({ kind: "beside", session: session.key })}>
                        {LINK_MAKING_COPY.beside.menu}
                      </Row>
                      <Menu.Separator style={MENU_RULE} />
                    </>
                  ) : null}
                  <Row phone={phone} disabled={canMove ? !canMove(-1) : first} reason={moveReason("session", -1, canMove ? !canMove(-1) : first)} onSelect={() => ops?.onMove(session.key, -1)}>
                    {SESSION_HEAD_COPY.moveUp}
                  </Row>
                  <Row phone={phone} disabled={canMove ? !canMove(1) : last} reason={moveReason("session", 1, canMove ? !canMove(1) : last)} onSelect={() => ops?.onMove(session.key, 1)}>
                    {SESSION_HEAD_COPY.moveDown}
                  </Row>
                  {part && ops?.onMoveToPart && part.moveTo.length === 0 ? (
                    <Row phone={phone} disabled reason={REASONS.onePart}>
                      {SESSION_HEAD_COPY.moveToPart}
                    </Row>
                  ) : null}
                  {part && ops?.onMoveToPart && part.moveTo.length > 0 ? (
                    <Menu.Sub>
                      <Menu.SubTrigger style={menuItem(true, phone)}>{SESSION_HEAD_COPY.moveToPart}</Menu.SubTrigger>
                      <Menu.Portal>
                        <MenuSubContent sideOffset={4} style={menuSurface()} onClick={(event) => event.stopPropagation()}>
                          {part.moveTo.map((to) => (
                            <Row key={to.key} phone={phone} onSelect={() => ops.onMoveToPart?.(session.key, to.key)}>
                              {to.label}
                            </Row>
                          ))}
                        </MenuSubContent>
                      </Menu.Portal>
                    </Menu.Sub>
                  ) : null}
                  {part && ops?.onWithAbove ? (
                    <SameStageRow part={part} phone={phone} onChange={(next) => ops.onWithAbove?.(session.key, next)} />
                  ) : null}
                  {onEdit ? (
                    <Row phone={phone} onSelect={onEdit}>
                      {SESSION_HEAD_COPY.edit}
                    </Row>
                  ) : null}
                  {selection ? (
                    <Row phone={phone} disabled={tiles === 0} reason={REASONS.noTiles} onSelect={() => selection.selectSession(session.key)}>
                      {MENU_COPY.selectAllInSession}
                    </Row>
                  ) : null}
                  {onColour ? (
                    <Row phone={phone} onSelect={() => head.current && onColour(head.current)}>
                      {SESSION_HEAD_COPY.colour}
                    </Row>
                  ) : null}
                  {ops?.onMergeUp && !first ? (
                    <Row phone={phone} onSelect={() => ops.onMergeUp?.(session.key)}>
                      {SESSION_HEAD_COPY.mergeUp}
                    </Row>
                  ) : null}
                  <RemoveRow label={MENU_COPY.removeSession} phone={phone} onSelect={() => ops?.onRemove(session.key)} />
                </MenuContent>
              </Menu.Portal>
            </Menu.Root>
          </span>
        ) : readerMenu || readerExtra ? (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexShrink: 0, marginLeft: session.date && !phone ? undefined : "auto", order: phone ? 2 : undefined }}>{readerExtra}{readerMenu}</span>
        ) : null}
      </div>
    </>
  );
}

function Row({ children, disabled, onSelect, phone, reason }: { children: ReactNode; disabled?: boolean; onSelect?: () => void; phone: boolean; reason?: string }) {
  const why = useReason(disabled ? reason : undefined);
  return (
    <>
      <Menu.Item disabled={disabled} onSelect={onSelect} style={menuItem(!disabled, phone)} {...why.props}>
        {children}
      </Menu.Item>
      {why.note}
    </>
  );
}

/** "Same stage as the session above": greyed on the first session of a part, with its reason. */
function SameStageRow({ part, phone, onChange }: { part: SessionPartInfo; phone: boolean; onChange: (on: boolean) => void }) {
  const why = useReason(part.firstInPart ? REASONS.noSessionAbove : undefined);
  return (
    <>
      <Menu.CheckboxItem checked={part.withAbove && !part.firstInPart} disabled={part.firstInPart} onCheckedChange={onChange} style={{ ...menuItem(!part.firstInPart, phone), gap: 8 }} {...why.props}>
        <span style={{ width: 16, display: "inline-flex" }}>
          <Menu.ItemIndicator>
            <Glyph name="check" size={size.icon} />
          </Menu.ItemIndicator>
        </span>
        {SESSION_HEAD_COPY.sameStage}
      </Menu.CheckboxItem>
      {why.note}
    </>
  );
}

/**
 * SW-05 Part 1: the session's Setup row, under its facts line, in the head's own quiet line (`DotLine`): "Setup", then the items' names,
 * cut with "and 3 more", each opening its window. Not drawn with no setup. On a phone it is one line, cut with an ellipsis, and opens a
 * sheet that lists every item as a row.
 */
export function SetupRow({ sessionKey, sessionNumber, entries, phone, onOpen }: { sessionKey: string; sessionNumber: number; entries: readonly SetupEntry[]; phone: boolean; onOpen?: (key: string, entry: SetupEntry) => void }) {
  const [sheet, setSheet] = useState(false);
  if (entries.length === 0) return null;
  const label = `${PLACEMENT_COPY.setupOf(sessionNumber)}: ${entries.map((entry) => entry.name).join(", ")}`;
  const linkStyle = { ...text(textStep.meta, 400, t.text2), background: "none", border: 0, padding: 0, margin: 0, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3, textDecorationColor: t.line, borderRadius: 4 } as const;
  if (phone) {
    return (
      <>
        <DotLine testId="setup-row">
          <button type="button" data-testid="setup-row-open" aria-haspopup="dialog" aria-label={label} onClick={() => setSheet(true)} style={{ ...linkStyle, textDecoration: "none", display: "block", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textAlign: "left", minHeight: 30 }}>
            <span style={{ color: t.label }}>{PLACEMENT_COPY.setup}</span> {entries.map((entry) => entry.name).join(", ")}
          </button>
        </DotLine>
        <BottomSheet open={sheet} onOpenChange={setSheet} title={PLACEMENT_COPY.setupOf(sessionNumber)}>
          <div data-testid="setup-sheet" style={{ display: "flex", flexDirection: "column" }}>
            {entries.map((entry) => (
              <button
                key={entry.id}
                type="button"
                data-testid="setup-sheet-row"
                onClick={() => {
                  setSheet(false);
                  onOpen?.(sessionKey, entry);
                }}
                style={{ ...menuItem(Boolean(onOpen), true), display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "center", gap: 2, background: "none", border: 0, width: "100%", textAlign: "left" }}
              >
                <span style={{ ...text(textStep.body, 500, t.text), overflowWrap: "anywhere" }}>{entry.name}</span>
                <span style={text(textStep.meta, 400, t.label)}>{entry.kind}</span>
              </button>
            ))}
          </div>
        </BottomSheet>
      </>
    );
  }
  const shown = entries.length > SETUP_ROW_NAMES + 1 ? entries.slice(0, SETUP_ROW_NAMES) : entries;
  const rest = entries.length - shown.length;
  return (
    <DotLine testId="setup-row">
      <span role="group" aria-label={label} style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 4, rowGap: 2 }}>
        <span style={{ color: t.label }}>{PLACEMENT_COPY.setup}</span>
        {shown.map((entry, i) => (
          <span key={entry.id} style={{ whiteSpace: "nowrap" }}>
            {onOpen ? (
              <button type="button" data-testid="setup-row-item" aria-haspopup="dialog" onClick={() => onOpen(sessionKey, entry)} style={linkStyle}>
                {entry.name}
              </button>
            ) : (
              <span data-testid="setup-row-item">{entry.name}</span>
            )}
            {/* SW-05a answer 1: a model-context repository not yet sent with a step is labelled by its Usage. */}
            {entry.context ? <span data-testid="setup-row-usage" style={{ color: t.label }}>{` · ${entry.kind}`}</span> : null}
            {i < shown.length - 1 ? (i === shown.length - 2 && rest === 0 ? " and" : ",") : null}
          </span>
        ))}
        {rest > 0 ? (
          onOpen ? (
            <button type="button" data-testid="setup-row-more" onClick={() => onOpen(sessionKey, entries[shown.length])} style={linkStyle}>
              {PLACEMENT_COPY.more(rest)}
            </button>
          ) : (
            <span data-testid="setup-row-more">{PLACEMENT_COPY.more(rest)}</span>
          )
        ) : null}
      </span>
    </DotLine>
  );
}
