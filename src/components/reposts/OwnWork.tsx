/* RP-05: work of the writer's own, one tile everywhere: in the box it is chosen in, on the card, in a reply and in a topic.

   Work from a draft is drawn from the copy (`copy`) and from nothing else: this never reads the draft. Over it, the draft's title and the day
   the copy was taken; once the draft is posted its title opens the build, and the copy stays as it was. A copy opens as itself
   (`CopyReader`). Posted work is live, under its build's title, and opens as a reposted original does. */

import { Suspense, lazy, useMemo, useState, type CSSProperties, type ReactNode } from "react";

import { MobileIcon } from "@/components/brand/MobileIcon";
import { PieceView } from "@/components/build/PieceView";
import { sliceOf, type PieceSlice } from "@/components/build/pieceSlice";
import { savedSliceOf } from "@/components/build/savedSlice";
import { useBuildReader } from "@/components/build/useBuildReader";
import type { XSize } from "@/components/gallery/xFeed";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import { pieceAddress } from "@/lib/build/addresses";
import { countsOfSteps } from "@/lib/build/stepAndOutputCounts";
import { KEPT_COPY, keptLine } from "@/lib/openbuilds/copyKept";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { copyNames, type OwnPiece, type OwnWork } from "@/lib/reposts/ownWork";
import type { PieceKey } from "@/lib/social";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";

import { BOX, Original, SessionFace, TILE_LINES, Waiting } from "./Original";
import { Gone, QuietLink, small, type Goes } from "./repostParts";
import type { OwnWorkRead } from "./useOwnWork";

const CopyReader = lazy(() => import("./CopyReader"));

const NOBODY = { id: "", handle: null, name: null, avatarUrl: null };
const COPY = REPOST_COPY.own;

/** The piece as the readers of a copy name it. A copy whose draft has gone has lost its id, and is found by the name it is given. A whole draft's copy is kept as a part's is: its steps, under its title. */
export const pieceKeyOf = (work: Pick<OwnWork, "of" | "ref">): PieceKey => (work.of === "step" ? { kind: "step", id: work.ref ?? "copied" } : { kind: work.of === "build" ? "part" : work.of, key: work.ref ?? "copy" });

/** "Session 2", "Step 2.1", or the size alone where a copy kept no number. */
export function nameOf(work: Pick<OwnWork, "of" | "copy">): string {
  const { number } = copyNames(work);
  return [COPY.size[work.of], number].filter(Boolean).join(" ");
}

/** Where it is from, to a reader: "Payroll engine for a small charity · Draft, 24 Dec", or the posted build's title, which opens it. */
export function FromLine({ work, live = true }: { work: OwnWork; live?: boolean }) {
  const title = work.title ?? COPY.untitled;
  return (
    <p data-testid="own-from" style={{ ...small(work.slug ? t.text2 : t.label), overflowWrap: "anywhere" }}>
      {work.slug ? (
        <QuietLink to={`/b2/${work.slug}`} live={live}>
          {title}
        </QuietLink>
      ) : work.copy ? (
        COPY.draft(title, work.day)
      ) : (
        title
      )}
    </p>
  );
}

/** A piece from inside a step ("Step 2.1") stands on its own here, so it is on a step's ground and not on the one it has inside a step. */
export const OWN_GROUND = { ["--inset" as string]: t.module };

const stepsIn = (slice: PieceSlice) => slice.steps.map((entry) => ({ id: entry.step.id, number: entry.step.number, title: entry.title }));
const factsOf = (slice: PieceSlice) => {
  const counts = countsOfSteps(slice.steps.map((entry) => entry.step), slice.outputs);
  return REPOST_COPY.facts(counts.steps, counts.outputs);
};

/** A copy, drawn from what it holds. It opens as itself, from its title or at the step that was pressed. */
function CopyTile({ work, size, live, menu }: { work: OwnWork; size: XSize; live: boolean; menu?: ReactNode }) {
  const theme = useResolvedTheme();
  const [open, setOpen] = useState<{ at: string | null; from: HTMLElement } | null>(null);
  const { copy, of, ref } = work;
  const key = useMemo(() => pieceKeyOf({ of, ref }), [of, ref]);
  const names = copyNames(work);
  const kept = keptLine(copy);
  const drawn = useMemo(() => (of === "step" ? null : savedSliceOf(copy, key, theme)), [of, copy, key, theme]);
  const phone = size === "phone";
  const tile =
    of === "step" ? (
      <div data-testid="own-step" style={{ ...BOX, borderRadius: 12, overflow: "hidden", ...OWN_GROUND }}>
        <PieceView piece={key} build={{ id: null, slug: null }} saved={copy} prefer="saved" badge={names.number ?? "·"} name={nameOf(work)} brief={TILE_LINES} phone={phone} noLink onPressStep={live ? (_id, from) => setOpen({ at: null, from }) : undefined} testId="own-step-tile" />
        {kept ? (
          <p data-testid="copy-kept" style={{ ...small(t.text2), padding: "0 14px 14px" }}>
            {kept}
          </p>
        ) : null}
      </div>
    ) : !drawn ? (
      <Gone>{KEPT_COPY.gone(of)}</Gone>
    ) : (
      <SessionFace
        testId={`own-${of}`}
        {...(of === "session" ? { tool: drawn.copy.sessions[0]?.tool ?? null } : null)}
        name={nameOf(work)}
        title={names.title}
        facts={kept ? null : factsOf(drawn.slice)}
        note={kept}
        steps={stepsIn(drawn.slice)}
        goes={(step): Goes => ({ onPress: (from) => setOpen({ at: step ?? null, from }) })}
        live={live}
        menu={menu}
      />
    );
  return (
    <>
      {tile}
      {open ? (
        <Suspense fallback={null}>
          <CopyReader work={work} at={open.at} returnTo={open.from} onClose={() => setOpen(null)} />
        </Suspense>
      ) : null}
    </>
  );
}

/** A part of a posted build, live: its name and its first steps, as a session is drawn. */
function PartTile({ work, live, menu }: { work: OwnWork; live: boolean; menu?: ReactNode }) {
  const theme = useResolvedTheme();
  const reading = useBuildReader(work.slug);
  const slice = useMemo(() => (reading.view && work.ref ? sliceOf(reading.view, { kind: "part", key: work.ref }, theme) : null), [reading.view, work.ref, theme]);
  if (reading.state === "loading") return <Waiting />;
  if (!slice) return <Gone>{KEPT_COPY.gone("part")}</Gone>;
  return <SessionFace testId="own-part" name={COPY.size.part} title={slice.part?.view.name ?? slice.part?.title ?? null} facts={factsOf(slice)} steps={stepsIn(slice)} goes={(step) => ({ to: pieceAddress(work.slug, step ? { kind: "node", id: step } : { kind: "part", id: work.ref ?? "" }) })} live={live} menu={menu} />;
}

function LiveTile({ work, size, live, menu }: { work: OwnWork; size: XSize; live: boolean; menu?: ReactNode }) {
  if (work.of === "part") return <PartTile work={work} live={live} menu={menu} />;
  return <Original bare live={live} size={size} work={{ of: work.of, buildId: work.buildId ?? "", slug: work.slug, title: work.title, nodeId: work.of === "step" ? work.ref : null, sessionKey: work.of === "session" ? work.ref : null, builder: NOBODY }} />;
}

export interface OwnWorkTileProps {
  work: OwnWork;
  size: XSize;
  /** Off in a box: it is a picture of what readers will see. */
  live?: boolean;
  /** The piece's menu, where the place has one (a reply's: report, hide, add to a draft). */
  menu?: ReactNode;
}

/** The tile and where it is from, as readers see it. A whole build says its own title. */
export function OwnWorkTile({ work, size, live = true, menu }: OwnWorkTileProps) {
  return (
    <div data-testid="own-work" data-copy={work.copy ? "" : undefined} style={{ minWidth: 0 }}>
      {work.of === "build" && !work.copy ? null : (
        <div style={{ marginBottom: 6 }}>
          <FromLine work={work} live={live} />
        </div>
      )}
      {work.copy ? <CopyTile work={work} size={size} live={live} menu={menu} /> : <LiveTile work={work} size={size} live={live} menu={menu} />}
    </div>
  );
}

/* ── in a box ── */

function RemoveButton({ name, phone, onClick }: { name: string; phone: boolean; onClick: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const box = phone ? 44 : 32;
  return (
    <button type="button" aria-label={COPY.remove(name)} onClick={onClick} {...handlers} style={{ appearance: "none", border: 0, background: state.hovered ? t.control : "none", padding: 0, width: box, height: box, borderRadius: 8, display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "none", color: t.text2, cursor: "pointer", margin: phone ? "-13px -14px -13px 0" : "-7px -8px -7px 0", ...ring(state.focusVisible) }}>
      <MobileIcon name="close" size={16} />
    </button>
  );
}

/** What a piece is called where it can be taken out: the name it was chosen by, else what it is. */
export const pieceName = (piece: OwnPiece, work: OwnWork | null): string => piece.name ?? ([work ? nameOf(work) : COPY.size[piece.input.kind], (work && (copyNames(work).title ?? work.title)) || null].filter(Boolean).join(" · ") || COPY.size[piece.input.kind]);

export interface OwnWorkInBoxProps {
  read: OwnWorkRead;
  size: XSize;
  onRemove: () => void;
  /** The box's own ground is a tile's, so its tiles stand one step up. */
  raised?: boolean;
  style?: CSSProperties;
}

/** One piece in the box: where it is from, a button that takes it out, and the tile readers will see. */
export function OwnWorkInBox({ read, size, onRemove, raised = false, style }: OwnWorkInBoxProps) {
  const { piece, work, waiting, words } = read;
  const from = work ? (work.copy ? COPY.fromDraft(work.title ?? COPY.untitled, work.day ?? "") : COPY.fromBuild(work.title ?? COPY.untitled)) : null;
  return (
    <div data-testid="own-in-box" style={{ minWidth: 0, ...(raised ? { ["--module" as string]: t.control } : null), ...style }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 18, marginBottom: 6 }}>
        <p style={{ ...small(), flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{from ?? piece.name}</p>
        <RemoveButton name={pieceName(piece, work)} phone={size === "phone"} onClick={onRemove} />
      </div>
      {work ? <div inert>{work.copy ? <CopyTile work={work} size={size} live={false} /> : <LiveTile work={work} size={size} live={false} />}</div> : waiting ? <Waiting /> : <Gone>{words ?? KEPT_COPY.gone(piece.input.kind)}</Gone>}
    </div>
  );
}

/** Said once, under everything in the box, while any of it is from a draft. */
export function DraftStaysPrivate({ style }: { style?: CSSProperties }) {
  return (
    <p data-testid="draft-stays-private" style={{ ...small(), ...style }}>
      {COPY.private}
    </p>
  );
}

export default OwnWorkTile;
