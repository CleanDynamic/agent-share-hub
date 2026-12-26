/* RP-03: the thing someone passed on, as every repost shows it: in the window, on a reposted step's or session's own card, and under
   someone's words. A step is the build page's own tile (`PieceView`), cut short, with one line under it for what it held. A session is its
   mark, its number, its title, its counts and its first three steps. A build is its builder, its title, its counts and its picture.

   RP-09: a step under words says so when the live step isn't what was passed on, and a session says how many steps it has now. Work that has
   gone is one quiet box, with nobody's name over it.

   Everything on it acts on the original. In the window it is a picture of what the feed will show, and can't be pressed (`live` off). */

import { Suspense, lazy, useCallback, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { ChangedSince } from "@/components/build/pieceParts";
import { PieceView } from "@/components/build/PieceView";
import { sliceOf } from "@/components/build/pieceSlice";
import { savedSliceOf } from "@/components/build/savedSlice";
import type { ViewerStart } from "@/components/build/sessionViewer/BuildViewers";
import { useBuildReader, type BuildReading } from "@/components/build/useBuildReader";
import { CARD_MEDIA_WIDTH, coverMedia, stillFor, useSignedMedia } from "@/components/gallery/cardMedia";
import type { XSize } from "@/components/gallery/xFeed";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import { pieceAddress } from "@/lib/build/addresses";
import { readGoneStep } from "@/lib/build/goneStep";
import type { NodeTree } from "@/lib/build/types";
import { countsOfSteps } from "@/lib/build/stepAndOutputCounts";
import { readBuildFacts } from "@/lib/reposts/builds";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { sessionSteps } from "@/lib/reposts/scopes";
import type { RepostPerson } from "@/lib/reposts/types";
import { PageLink } from "@/lib/routing/PageLink";
import { shortAge } from "@/lib/social/time";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, SENTIENT } from "@/lib/theme/type";
import { toolName } from "@/lib/tools/registry";
import { ADDRESS_COPY } from "@/pages/site/build/AddressGone";
import { ToolMark } from "@/pages/site/compose/refinedPieces";
import { NumberBadge, QUIET_LINE } from "@/pages/site/compose/tileRecipes";

import { hasStep, stepChanged } from "./changedStep";
import { By, Gone, QuietLink, oneLine, small, type Goes } from "./repostParts";

const BuildViewer = lazy(() => import("@/components/build/sessionViewer/BuildViewer"));

/** The lines of its own words a step's tile shows on a card; one while a phone's keyboard is open. */
export const TILE_LINES = 4;
const FIRST_STEPS = 3;
/** From the tile to the line that says it has changed. */
const UNDER = 8;

export interface Work {
  of: "build" | "session" | "step";
  buildId: string;
  slug: string | null;
  title: string | null;
  postedAt?: string | null;
  nodeId?: string | null;
  sessionKey?: string | null;
  /** A step's stored copy, drawn in place of the live step. */
  snapshot?: Record<string, unknown> | null;
  /** RP-09: how many steps a session had when it was passed on with words. Null says nothing about it. */
  seenSteps?: number | null;
  builder: RepostPerson;
}

export interface OriginalProps {
  work: Work;
  size: XSize;
  /** Off in the window: it can't be pressed there. */
  live?: boolean;
  /** The window with a phone's keyboard open: its title and first line. */
  tight?: boolean;
  /** The card already names its builder, or it is the writer's own (RP-05). */
  bare?: boolean;
}

const text15 = (weight: 400 | 600 = 400): CSSProperties => ({ fontFamily: FIGTREE, fontSize: 15, lineHeight: "20px", fontWeight: weight, color: t.text });
export const BOX: CSSProperties = { background: t.module, borderRadius: 14, minWidth: 0 };

/** The build a step or a session is from, under its builder's name. */
export function BuildLine({ work, live = true }: { work: Pick<Work, "slug" | "title">; live?: boolean }) {
  if (!work.title) return null;
  return (
    <span data-testid="repost-build" style={{ display: "block", marginTop: 4, minWidth: 0, ...small(t.text2), overflowWrap: "anywhere" }}>
      <QuietLink to={work.slug ? `/b2/${work.slug}` : null} live={live} style={small(t.text2)}>
        {work.title}
      </QuietLink>
    </span>
  );
}

/** Its place, kept while its build is on the way. */
export const Waiting = () => <div aria-busy="true" data-testid="original-waiting" style={{ ...BOX, minHeight: 120 }} />;

function BuildTile({ work, live, tight, bare }: { work: Work; live: boolean; tight: boolean; bare: boolean }) {
  const { data, isPending, isError } = useQuery({ queryKey: ["reposts", "build", work.buildId], queryFn: () => readBuildFacts(work.buildId), staleTime: 60_000, refetchOnWindowFocus: false });
  const cover = useMemo(() => (data ? coverMedia(data.build) : null), [data]);
  const src = useSignedMedia(useMemo(() => (cover && !tight ? [{ ...cover, slotWidth: CARD_MEDIA_WIDTH }] : []), [cover, tight]));
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  if (isError && !data) return <Gone>{REPOST_COPY.unread}</Gone>;
  if (!isPending && !data) return <Gone>{REPOST_COPY.gone.build}</Gone>;
  const title = work.title ?? data?.build.title ?? null;
  const slug = work.slug ?? data?.build.slug ?? null;
  const posted = work.postedAt ?? data?.build.published_at ?? null;
  const facts = [REPOST_COPY.buildFacts(data?.sessions ?? 0, data?.steps ?? 0), posted ? shortAge(posted) : null].filter(Boolean).join(" · ");
  const still = cover ? stillFor(src, cover) : null;
  const inside = (
    <>
      <span style={{ display: "block", marginTop: 6, fontFamily: SENTIENT, fontWeight: 400, fontSize: 17, lineHeight: "22px", color: t.text, overflowWrap: "anywhere" }}>{title}</span>
      {facts ? <span style={{ display: "block", marginTop: 2, ...small(t.text2) }}>{facts}</span> : null}
    </>
  );
  const picture = cover && !tight ? <span style={{ display: "block", width: "100%", aspectRatio: "16 / 9", background: t.well }}>{still ? <img src={still} alt="" style={{ display: "block", width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }} /> : null}</span> : null;
  const link: CSSProperties = { display: "block", color: "inherit", textDecoration: "none", ...ring(state.focusVisible) };
  return (
    <div data-testid="original-build" style={{ ...BOX, overflow: "hidden" }}>
      {bare ? null : (
        <div style={{ padding: "14px 14px 0" }}>
          <By person={work.builder} live={live} />
        </div>
      )}
      {live && slug ? (
        <PageLink to={`/b2/${slug}`} {...handlers} style={{ ...link, borderRadius: 14 }}>
          <span style={{ display: "block", padding: bare ? "8px 14px 14px" : "0 14px 14px" }}>{inside}</span>
          {picture}
        </PageLink>
      ) : (
        <>
          <div style={{ padding: bare ? "8px 14px 14px" : "0 14px 14px" }}>{inside}</div>
          {picture}
        </>
      )}
    </div>
  );
}

export interface SessionFaceProps {
  /** Absent for a part, which has no one harness. */
  tool?: string | null;
  /** "Session 2". */
  name: string;
  title: string | null;
  facts: string | null;
  /** RP-05: what a copy too long to keep whole kept. */
  note?: string | null;
  /** Every step, in order; the first three are drawn and the rest counted. */
  steps: readonly { id: string; number: string; title: string }[];
  /** Where the session goes, and where each step does. */
  goes: (step?: string) => Goes;
  live: boolean;
  tight?: boolean;
  /** Whose it is, over it. */
  by?: ReactNode;
  /** RP-05: the piece's menu, where the place has one. */
  menu?: ReactNode;
  testId: string;
}

/** A session as every repost shows it: its mark, its number, its title, its counts and its first three steps. RP-05: a copy of one too. */
export function SessionFace({ tool, name, title, facts, note, steps, goes, live, tight = false, by, menu, testId }: SessionFaceProps) {
  const harness = toolName(tool ?? "") ?? tool;
  const shown = tight ? [] : steps.slice(0, FIRST_STEPS);
  const more = steps.length - shown.length;
  return (
    <div data-testid={testId} style={{ ...BOX, padding: 14 }}>
      {by ? <div style={{ marginBottom: 12 }}>{by}</div> : null}
      <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
        {tool === undefined ? null : <ToolMark tool={tool} size={20} />}
        <QuietLink {...goes()} live={live} style={{ ...text15(600), flex: "none" }}>
          {name}
        </QuietLink>
        {harness ? <span style={{ ...small(), ...oneLine }}>{harness}</span> : null}
        {menu ? <span style={{ marginLeft: "auto", flex: "none" }}>{menu}</span> : null}
      </span>
      {title ? (
        <span style={{ display: "block", marginTop: 4, ...text15(), overflowWrap: "anywhere" }}>
          <QuietLink {...goes()} live={live} again style={text15()}>
            {title}
          </QuietLink>
        </span>
      ) : null}
      {facts ? (
        <span data-testid="session-facts" style={{ display: "block", ...small(t.text2) }}>
          {facts}
        </span>
      ) : null}
      {note ? (
        <span data-testid="copy-kept" style={{ display: "block", ...small(t.text2) }}>
          {note}
        </span>
      ) : null}
      {shown.length > 0 ? (
        <ol aria-label={name} style={{ listStyle: "none", margin: "10px 0 0", padding: 0, display: "flex", flexDirection: "column", gap: 2 }}>
          {shown.map((entry) => (
            <li key={entry.id} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 36, minWidth: 0 }}>
              <NumberBadge>{entry.number}</NumberBadge>
              <QuietLink {...goes(entry.id)} live={live} style={{ ...text15(), ...oneLine }}>
                {entry.title}
              </QuietLink>
            </li>
          ))}
          {more > 0 ? <li style={{ ...small(), paddingLeft: 38 }}>{REPOST_COPY.moreSteps(more)}</li> : null}
        </ol>
      ) : null}
    </div>
  );
}

/** RP-07: pressed, it opens whole over the page, from its top or at the step that was pressed. */
function SessionTile({ work, live, tight, bare }: { work: Work; live: boolean; tight: boolean; bare: boolean }) {
  const theme = useResolvedTheme();
  const [open, setOpen] = useState<{ start: ViewerStart; from: HTMLElement } | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const reading = useBuildReader(work.slug);
  const slice = useMemo(() => (reading.view && work.sessionKey ? sliceOf(reading.view, { kind: "session", key: work.sessionKey }, theme) : null), [reading.view, work.sessionKey, theme]);
  if (reading.state === "loading") return <Waiting />;
  const group = slice?.groups[0];
  // A session whose steps have all been removed or moved can still be named in the build. There is nothing of it to show.
  if (!slice || !group || sessionSteps(group) === 0) return <Gone>{reading.state === "failed" ? REPOST_COPY.unread : reading.published ? REPOST_COPY.gone.session : REPOST_COPY.gone.build}</Gone>;
  const steps = sessionSteps(group);
  const { outputs } = countsOfSteps(slice.steps.map((entry) => entry.step), slice.outputs);
  const face = (
    <SessionFace
      testId="original-session"
      tool={group.tool}
      name={REPOST_COPY.session(group.number)}
      title={group.title ?? null}
      facts={REPOST_COPY.facts(steps, outputs)}
      steps={slice.steps.map((entry) => ({ id: entry.step.id, number: entry.step.number, title: entry.title }))}
      goes={(step) => ({ onPress: (from) => setOpen({ start: { kind: "session", key: work.sessionKey ?? "", step }, from }) })}
      live={live}
      tight={tight}
      by={
        bare ? null : (
          <>
            <By person={work.builder} live={live} />
            <BuildLine work={work} live={live} />
          </>
        )
      }
    />
  );
  return (
    <>
      {face}
      {live && typeof work.seenSteps === "number" && work.seenSteps !== steps ? (
        <p data-testid="steps-now" style={{ ...QUIET_LINE, marginTop: UNDER }}>
          {REPOST_COPY.stepsNow(steps)}
        </p>
      ) : null}
      {open && work.slug ? (
        <Suspense fallback={null}>
          <BuildViewer slug={work.slug} start={open.start} returnTo={open.from} onClose={close} />
        </Suspense>
      ) : null}
    </>
  );
}

const idsIn = (tree: readonly NodeTree[]): string[] => tree.flatMap((node) => [node.id, ...idsIn(node.children ?? [])]);

/** RP-09: where a removed step was, as the build page says it (CN-12). Its own id is needed, which only a card read before it went still has. */
function StepGone({ work, live, reading }: { work: Work; live: boolean; reading: BuildReading }) {
  const near = useQuery({
    queryKey: ["build", "readGoneStep", work.buildId, work.nodeId],
    queryFn: () => readGoneStep(work.buildId, work.nodeId as string, new Set(idsIn(reading.tree ?? []))),
    enabled: live && Boolean(work.nodeId && reading.tree && work.slug),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  }).data?.nearest;
  const theme = useResolvedTheme();
  const number = near && reading.view ? sliceOf(reading.view, { kind: "step", id: near }, theme)?.steps[0]?.step.number : null;
  const to = near && number ? pieceAddress(work.slug, { kind: "node", id: near }) : null;
  return (
    <Gone
      then={
        to && number ? (
          <Link to={to} style={{ color: t.text, textDecoration: "underline", textUnderlineOffset: 3 }}>
            {ADDRESS_COPY.nearest(REPOST_COPY.step(number))}
          </Link>
        ) : null
      }
    >
      {REPOST_COPY.gone.step}
    </Gone>
  );
}

function StepTile({ work, size, live, tight, bare }: { work: Work; size: XSize; live: boolean; tight: boolean; bare: boolean }) {
  const theme = useResolvedTheme();
  const reading = useBuildReader(work.slug);
  const id = work.nodeId ?? "";
  const slice = useMemo(() => (reading.view && id ? sliceOf(reading.view, { kind: "step", id }, theme) : null), [reading.view, id, theme]);
  const entry = slice?.steps[0] ?? null;
  const saved = work.snapshot ?? undefined;
  /* In the window there is nothing to say: what is reposted there is the step as it is now. */
  const changed = useMemo(() => live && stepChanged(saved, reading, id), [live, saved, reading, id]);
  /* What it held is the copy's to say once the live step is another. */
  const shown = useMemo(() => (changed ? savedSliceOf(saved, { kind: "step", id }, theme)?.slice : slice), [changed, saved, id, theme, slice]);
  const holds = shown?.steps[0];
  const sent = (holds?.sentWith.length ?? 0) + (holds?.step.attachments?.length ?? 0);
  const made = (holds && shown?.outputs[holds.step.id]) ?? [];
  const held = [sent > 0 ? REPOST_COPY.sentWith(sent) : null, made.length > 0 ? REPOST_COPY.made(made[0].name, made.length - 1) : null].filter(Boolean).join(" · ");
  /* RP-09: a build that can't be read any more, or has lost the step, says so, whatever copy of it this card still holds. */
  if (work.slug && (reading.state === "missing" || (reading.state === "found" && !reading.published))) return <Gone>{REPOST_COPY.gone.build}</Gone>;
  if (hasStep(reading, id) === false && (work.slug || !saved)) return <StepGone work={work} live={live} reading={reading} />;
  if (!saved && reading.state === "failed") return <Gone>{REPOST_COPY.unread}</Gone>;
  const tile = reading.state === "loading" && !saved ? (
    <Waiting />
  ) : (
    <div data-testid="original-step" style={{ ...BOX, borderRadius: 12, overflow: "hidden" }}>
      <PieceView piece={{ kind: "step", id }} build={{ id: work.buildId, slug: work.slug, title: work.title }} saved={saved} prefer={saved ? "saved" : "live"} badge={saved ? entry?.step.number : undefined} phone={size === "phone"} brief={tight ? 1 : TILE_LINES} noLink opens={live} testId="original-step-tile" />
      {held && !tight ? <p data-testid="step-held" style={{ ...small(t.text2), padding: "0 14px 14px", overflowWrap: "anywhere" }}>{held}</p> : null}
    </div>
  );
  if (bare) return tile;
  const number = entry?.step.number;
  return (
    <div>
      <div style={{ marginBottom: 8 }}>
        <By person={work.builder} live={live} />
        <BuildLine work={work} live={live} />
      </div>
      {tile}
      {changed ? (
        <div style={{ marginTop: UNDER }}>
          <ChangedSince words={REPOST_COPY.changed} name={number ? REPOST_COPY.step(number) : REPOST_COPY.theStep} to={pieceAddress(work.slug, { kind: "node", id })} />
        </div>
      ) : null}
    </div>
  );
}

export function Original({ work, size, live = true, tight = false, bare = false }: OriginalProps) {
  const tile = work.of === "build" ? <BuildTile work={work} live={live} tight={tight} bare={bare} /> : work.of === "session" ? <SessionTile work={work} live={live} tight={tight} bare={bare} /> : <StepTile work={work} size={size} live={live} tight={tight} bare={bare} />;
  return live ? tile : <div inert>{tile}</div>;
}

export default Original;
