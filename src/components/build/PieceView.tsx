/* CS-13b: a step, a session or a part drawn in full, wherever it appears.

   It draws through the build page's own List (`BuildList`, read only: CS-02), given the piece's slice of the build, so a piece looks as
   it does on the build page: a part's outline, each session's frame, every step's tile with its number and the notepad layer. Nothing
   is shortened. A long piece can be hidden ("Hide steps" / "Show 12 steps"); hiding never shortens what is shown when it is open.

   WHAT IT DRAWS FROM. Published work is read live (`useBuildReader`: one read per build per page). A draft's piece, or a piece the
   build no longer has, draws from the saved copy that came with it (a comment's, a post's, Library's), and says so beside the
   "Open in" line. A caller that holds a copy it wants drawn as it was (a quote, a suggestion) passes `prefer="saved"`.

   The head carries the piece menu the caller gives (`menu`, CS-05, for the piece's size); each step keeps its own. The only line of
   words is "Open in <build>", linking to the piece's address (CS-06). */

import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { PieceActionsProvider } from "@/components/build/pieceActions";
import { PartRegistryProvider, type PartRegistry } from "@/components/build/partNav";
import { EditedStepTile } from "@/components/build/pieceParts";
import { sliceOf, type PieceSlice } from "@/components/build/pieceSlice";
import { copyOf, treeOf, type SavedCopy } from "@/components/build/savedPiece";
import { PressedStep } from "@/components/build/stepViewer/PressedStep";
import { useBuildReader, type BuildReading } from "@/components/build/useBuildReader";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import { pieceAddress } from "@/lib/build/addresses";
import { groupKey } from "@/lib/build/graph";
import { refKindOf } from "@/lib/build/postRefs";
import { parentNumberOf, placeNameOf } from "@/lib/build/stepGroups";
import type { ReaderStep } from "@/lib/build/readerSteps";
import { copyText } from "@/lib/connect/copyText";
import { readGroupFields } from "@/lib/build/groupSnapshot";
import { readSnapshot, type MarkedWord, type PieceKey, type PieceSnapshot } from "@/lib/social";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, textStep } from "@/lib/theme/type";
import { copyTextOf, namesIn } from "@/pages/site/build/BuildSteps";
import { readerViewOf, type ReaderBuildView } from "@/pages/site/build/readerView";
import { BriefTileContext, BuildList, type BuildListProps } from "@/pages/site/compose/BuildList";
import { BuildLinksProvider } from "@/components/build/DefinedLinks";
import { GroupLabelsProvider } from "@/pages/site/compose/groupLabels";
import { sourceSessions } from "@/pages/site/compose/sourcesModel";
import { QUIET_LINE } from "@/pages/site/compose/tileRecipes";

export const PIECE_VIEW_COPY = {
  hide: "Hide steps",
  show: (n: number) => `Show ${n} ${n === 1 ? "step" : "steps"}`,
  openIn: (title: string) => `Open in ${title}`,
  from: (title: string, handle: string) => `From ${title} by @${handle}`,
  openInBuild: "Open in the build",
  gone: "No longer in the build",
  old: "Saved before full copies were kept",
} as const;

export interface PieceViewProps {
  piece: PieceKey;
  build: { id?: string | null; slug: string | null; title?: string | null };
  /** The copy that came with the place (a comment's snapshot, a post's, Library's), drawn when the build cannot give the piece. */
  saved?: unknown;
  /** `saved`: draw the copy even when the build is there (a quote or suggestion keeps the piece as it was). */
  prefer?: "live" | "saved";
  /** A name for the piece when its copy has one ("Design"), for a part's outline. */
  name?: string | null;
  phone?: boolean;
  /** The piece menu for this piece's size, in its head. */
  menu?: ReactNode;
  /** A line under the piece: "Changed since this comment", or anything else the place says. */
  note?: ReactNode;
  /** Under the steps: whatever the place adds. */
  extra?: ReactNode;
  /** A step being suggested or shown as suggested: the word after its kind ("Suggestion", "Used"), the words marked against the original, or the field the words are written in (CS-07), and the controls under them. The key text is then the place's, in the notepad layer. */
  mark?: string | null;
  marked?: readonly MarkedWord[] | null;
  editor?: ReactNode;
  controls?: ReactNode;
  /** The number badge when the build cannot give the step's number. */
  badge?: string;
  /** A view already read (a dev page, a test). Replaces the read. */
  reader?: ReaderBuildView | null;
  testId?: string;
  /** The builder's handle: with the build's title it makes the credit, "From <build> by @<builder>", before "Open in". */
  by?: string | null;
  /** Draws no "Open in" line (the place has the link already). */
  noLink?: boolean;
  /** CN-06: one more link on the "Open in" line, after it ("Answer with a build"). It keeps the line when there is no address. */
  after?: ReactNode;
  /** SW-04a: starts folded to its head and count, as a long session starts in the composer; the visit opens it. */
  startFolded?: boolean;
  /** ST-04: a press on a step in it opens the step viewer on that step of its build (a post's, a comment's or a reply's piece). A draft's piece has no build to open, so it does not. */
  opens?: boolean;
  /** RP-03: a step's tile cut short for a repost card: this many lines of its words, and nothing of what went in or came out. */
  brief?: number;
}

const words = (px: number, weight: 400 | 500 | 600, color: string, line: number) => ({ fontFamily: FIGTREE, fontSize: px, fontWeight: weight, lineHeight: `${line}px`, color }) as const;

const none = () => undefined;
const no = async () => false;
const NO_IDS: ReadonlySet<string> = new Set();

/** The List's props for a slice: read only, no maker callbacks (the same set `StepsList` gives it). */
function listPropsOf(slice: PieceSlice, phone: boolean, shut: ReadonlySet<string>, open: boolean, onFold: (key: string) => void, onPart: () => void, onCopy: (id: string) => void): BuildListProps {
  const raw = slice.steps.map((entry) => entry.step);
  const groups = slice.groups;
  const setup: Record<string, number> = {};
  const when: Record<string, string> = {};
  for (const entry of slice.steps) {
    if (entry.chat?.kind !== "new") continue;
    if (entry.chat.setup?.length) setup[entry.chat.key] = entry.chat.setup.length;
    if (entry.chat.runsWhen) when[entry.chat.key] = entry.chat.runsWhen;
  }
  /* A session piece always has its head, even a lone session with nothing to say there (`dividers` leaves that one out). */
  const heads = new Map(sourceSessions(groups, raw, [], {}, setup, when, "reader").flatMap((session) => {
    const first = groups.find((group) => groupKey(group) === session.key)?.stepNumbers[0];
    return first ? [[first, session] as const] : [];
  }));
  const withTiles = new Set(groups.filter((group) => group.stepNumbers.length > 0).map((group) => groupKey(group)));
  const flat = new Map<string, ReaderStep>();
  const visit = (list: readonly ReaderStep[]) => list.forEach((entry) => (flat.set(entry.step.id, entry), visit(entry.children)));
  visit(slice.steps);
  visit(slice.made);
  const part = slice.part ? { parts: [{ ...slice.part, view: { ...slice.part.view, collapsed: !open } }], withAbove: new Set<string>(), onToggle: onPart } : undefined;
  return {
    reader: true,
    piece: true,
    openOnClick: false,
    onCopyStep: onCopy,
    outside: (id) => (flat.get(id)?.outside.length ? flat.get(id)?.outside : undefined),
    phone,
    steps: raw,
    groups,
    costGroups: undefined,
    dividers: heads,
    emptySessions: sourceSessions(groups, raw, [], {}, setup, when, "reader").filter((row) => !withTiles.has(row.key)),
    names: namesIn(slice.steps),
    // TR-03: what each step brought back is drawn inside it, as on the build page.
    outputs: slice.outputs,
    suggestions: [],
    intoResult: NO_IDS,
    results: [],
    selectedId: null,
    onSelect: none,
    collapsed: part ? new Set<string>() : shut,
    onToggleCollapsed: onFold,
    parts: part,
    onRename: none,
    onMove: none,
    onRemove: none,
    onAccept: none,
    onDismiss: none,
    onAddPrompt: no,
    onAddAgentPrompt: no,
    onAddAgentTo: none,
  } as BuildListProps;
}

/** What is drawn and where it came from. */
interface Drawn {
  slice: PieceSlice;
  view: ReaderBuildView;
  source: "live" | "saved";
  copy: SavedCopy | null;
}

const IDLE: BuildReading = { state: "missing", view: null, published: false, build: null };

/** A piece that draws from what it was given (a view, or the copy it keeps) reads nothing, and needs no query client. */
export function PieceView(props: PieceViewProps) {
  if (props.reader || (props.prefer === "saved" && props.saved)) return <PieceDrawing {...props} reading={IDLE} />;
  return <ReadingPiece {...props} />;
}

function ReadingPiece(props: PieceViewProps) {
  const reading = useBuildReader(props.build.slug);
  return <PieceDrawing {...props} reading={reading} />;
}

function PieceDrawing({ piece, build, saved, prefer = "live", name, phone = false, menu, note, extra, mark, marked, editor, controls, badge, reader, reading, testId = "piece-view", noLink = false, by = null, after, startFolded = false, opens = false, brief = 0 }: PieceViewProps & { reading: BuildReading }) {
  const theme = useResolvedTheme();
  const live = reader ?? reading.view;
  const liveSlice = useMemo(() => (live && (reader || reading.published) ? sliceOf(live, piece, theme, name) : null), [live, reader, reading.published, piece, theme, name]);

  const drawn = useMemo<Drawn | null>(() => {
    const keep = prefer === "saved" || !liveSlice;
    if (!keep && liveSlice && live) return { slice: liveSlice, view: live, source: "live", copy: null };
    const copy = saved ? copyOf(saved, piece) : null;
    if (!copy) return liveSlice && live ? { slice: liveSlice, view: live, source: "live", copy: null } : null;
    const { tree, making } = treeOf(copy);
    const view = readerViewOf({ making: making as never }, tree, new Map());
    const slice = view ? sliceOf(view, copy.kind === "step" ? { kind: "step", id: copy.step?.id ?? "" } : piece.kind === "session" ? { kind: "session", key: copy.sessions[0]?.key ?? piece.key } : { kind: "part", key: piece.kind === "part" ? piece.key : "" }, theme, copy.title ?? name) : null;
    /* A lone step's copy has no place in a build: it keeps the number it had, when the place says one. */
    /* SW-03 P2: the tiles sent with it keep theirs under it ("2.1", "Step 2"), never the copy's own "1.1". */
    /* A place with no number for it (Library's "·") reads the number the copy was made with. */
    const head = /^\d/.test(badge ?? "") ? (badge as string) : (readGroupFields(saved).number ?? null);
    const renumber = (entry: ReaderStep, top = true): ReaderStep => {
      /* TR-03: a piece a step brought back, on its own: its number is the copy's ("4.2"), and so is its step's. */
      if (top && entry.step.madeIn) {
        const place = head ?? entry.step.number;
        return { ...entry, step: { ...entry.step, number: place, madeIn: { ...entry.step.madeIn, number: parentNumberOf(place) ?? entry.step.madeIn.number } } };
      }
      const number = top ? (badge ?? entry.step.number) : head ? entry.step.number.replace(/^1(?=\.|$)/, head) : entry.step.number;
      const inside = entry.step.inside && head ? { ...entry.step.inside, label: entry.step.inside.label.replace(/\b1\b/, head) } : entry.step.inside;
      const sentWith = entry.sentWith.map((one) => renumber(one, false));
      return { ...entry, sentWith, step: { ...entry.step, number, ...(inside ? { inside } : null), ...(entry.step.sentWith ? { sentWith: sentWith.map((one) => one.step) } : null) } };
    };
    const numbered = slice && copy.kind === "step" && (badge || copy.step?.made) ? { ...slice, steps: slice.steps.map((entry) => renumber(entry)) } : slice;
    return view && numbered ? { slice: numbered, view, source: "saved", copy } : null;
  }, [liveSlice, live, saved, piece, prefer, theme, name, badge]);

  /* The state of the fold is the visit's: it is not stored. */
  const [open, setOpen] = useState(!startFolded);
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set());
  const registry = useMemo<PartRegistry>(() => new Map(), []);

  /* LP-05: the groups are read from the whole build, so a quoted session still names the ones it ran beside. */
  const from = drawn?.view;
  const whole = useMemo(() => from && { steps: from.steps.map((entry) => entry.step), groups: from.map.groups, outputs: from.map.outputs, built: (from.built ?? []).map((piece) => ({ step: piece.entry.step, madeBy: piece.madeBy, session: piece.session })) }, [from]);

  if (!drawn) return reading.state === "loading" ? <div data-testid={testId} aria-busy="true" style={{ minHeight: 48 }} /> : null;
  const { slice, view, source, copy } = drawn;
  const editing = piece.kind === "step" && (mark !== undefined || marked !== undefined || editor !== undefined || controls !== undefined);
  const keys = slice.groups.map((group) => groupKey(group));
  const shut = open ? folded : new Set(keys);
  const flat = new Map<string, ReaderStep>();
  const visit = (list: readonly ReaderStep[]) => list.forEach((entry) => (flat.set(entry.step.id, entry), visit(entry.children)));
  visit(slice.steps);
  visit(slice.made);
  const copyStep = (id: string) => {
    const entry = flat.get(id);
    if (entry) void copyText(copyTextOf(entry));
  };
  const toggle = () => setOpen((was) => !was);
  const longer = piece.kind !== "step" && slice.count > 1;
  /* On a phone the head has no room for the words: the head's own chevron folds the piece. */
  const hideToggle = longer && !phone ? (
    <button type="button" data-testid="piece-view-toggle" aria-expanded={open} onClick={toggle} style={{ ...words(textStep.meta, 500, t.text, 20), background: "none", border: 0, padding: "4px 0", cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3, textDecorationColor: t.line, whiteSpace: "nowrap" }}>
      {open ? PIECE_VIEW_COPY.hide : PIECE_VIEW_COPY.show(slice.count)}
    </button>
  ) : undefined;
  const props = listPropsOf(
    slice,
    phone,
    shut,
    open,
    (key) => setFolded((before) => { const next = new Set(before); if (next.has(key)) next.delete(key); else next.add(key); return next; }),
    toggle,
    copyStep,
  );
  props.pieceHead = hideToggle;

  const address = pieceAddress(build.slug, piece.kind === "step" ? { kind: "node", id: piece.id } : { kind: piece.kind, id: piece.key });
  const title = build.title?.trim() || null;
  const credit = by && title ? PIECE_VIEW_COPY.from(title, by) : null;
  /* Gone only once the build is read and the piece is not in it: never while the read is on its way, nor for a draft's copy. */
  const gone = source === "saved" && prefer !== "saved" && (reading.state === "missing" || (reading.state === "found" && reading.published));
  const label = copy?.old ? PIECE_VIEW_COPY.old : null;
  const entry = slice.steps[0];
  /* TR-03: a piece from inside a step says where it is: "4.2 · Code · Step 4". */
  const place = piece.kind === "step" && entry && (entry.step.madeIn || entry.step.inside) && entry.step.number.includes(".") ? placeNameOf(entry.step.number, refKindOf(entry.step)) : null;
  const derived: PieceSnapshot = { type: entry?.step.kind ?? "step", title: entry?.title ?? null, payload: { text: entry?.step.text ?? "", ...(entry?.step.model ? { model: entry.step.model } : null), ...(entry?.step.tool ? { tool: entry.step.tool } : null) } };
  const own = saved ? readSnapshot(saved) : null;
  const press = opens && build.slug && !editor ? { slug: build.slug, only: editing && piece.kind === "step" ? piece.id : null, name: name ?? "Step" } : null;
  const body = editing ? (
    <EditedStepTile testId={`${testId}-tile`} badge={entry?.step.number ?? badge ?? "·"} name={name ?? "Step"} snapshot={own ?? derived} mark={mark} marked={marked} editor={editor} controls={controls} menu={menu} phone={phone} />
  ) : (
    <PieceActionsProvider value={{ build: { id: build.id ?? "", slug: build.slug, title: build.title ?? null } }}>
      <PartRegistryProvider registry={registry}>
        <BuildLinksProvider making={view.making} build={whole}>
          <GroupLabelsProvider making={view.making}>
            <BriefTileContext.Provider value={brief}>
              <BuildList {...props} />
            </BriefTileContext.Provider>
          </GroupLabelsProvider>
        </BuildLinksProvider>
      </PartRegistryProvider>
    </PieceActionsProvider>
  );

  return (
    <section data-testid={testId} role="group" data-piece-kind={piece.kind} data-piece-place={place ?? undefined} data-source={source} data-collapsed={open ? undefined : "true"} aria-label={editing ? undefined : (name ?? piece.kind)} style={{ display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 }}>
      {place ? <p data-testid="piece-view-place" style={QUIET_LINE}>{place}</p> : null}
      {press ? <PressedStep {...press}>{body}</PressedStep> : body}
      {extra}
      {label ? (
        <p data-testid="piece-view-old" style={{ ...words(textStep.meta, 400, t.label, 17), margin: 0 }}>
          {label}
        </p>
      ) : null}
      {note}
      {(!noLink && address) || credit || after ? (
        <p data-testid="piece-view-open" style={{ ...QUIET_LINE, display: "flex", flexWrap: "wrap", gap: space[2] }}>
          {credit ? <span data-testid="piece-view-credit">{credit}{!noLink && address ? " ·" : ""}</span> : null}
          {!noLink && address ? <Link to={address} style={{ color: t.text2, textDecoration: "underline", textUnderlineOffset: 3 }}>
            {title ? PIECE_VIEW_COPY.openIn(title) : PIECE_VIEW_COPY.openInBuild}
          </Link> : null}
          {gone ? (
            <span data-testid="piece-view-gone" style={{ color: t.lit }}>
              {PIECE_VIEW_COPY.gone}
            </span>
          ) : null}
          {after ? <span style={{ marginLeft: (!noLink && address) || credit ? space[2] : 0 }}>{after}</span> : null}
        </p>
      ) : gone ? (
        <p data-testid="piece-view-gone" style={{ ...QUIET_LINE, color: t.lit }}>
          {PIECE_VIEW_COPY.gone}
        </p>
      ) : null}
    </section>
  );
}

