/* RP-07: a session, read in one scroll: its mark, its title and what it was built with, once; then each of its steps as the build page draws
   it, open, with everything it holds. The session viewer reads a build's session here, and `CopyReader` a copy of one.

   THE READING PLACE. The step being read is the last that starts above a line near the top; at the very end it is the last one. A step that
   was asked for is the one being read until the reader scrolls, even where the page is too short to bring it to the top.

   NOTHING ABOVE IT MOVES. The step asked for is drawn first, then the ones either side, then the rest, and `keepPlace` puts the scroll right
   in the same frame when one above it takes its height. Scrolling only scrolls: no pull at either end does anything. */

import { memo, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";

import { PieceView } from "@/components/build/PieceView";
import { noMotion } from "@/components/post/media/viewerMotion";
import { VIEWER_TIMING } from "@/components/post/media/viewerRecipe";
import { readingAt, type ReadSession } from "@/lib/build/readSession";
import type { ReaderStep } from "@/lib/build/readerSteps";
import { keepPlace } from "@/lib/keepPlace";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import type { ReaderBuildView } from "@/pages/site/build/readerView";
import { ReadingListContext } from "@/pages/site/compose/BuildList";
import { StepNumberContext, type StepNumberPress } from "@/pages/site/compose/StepNumber";
import { ToolMark } from "@/pages/site/compose/refinedPieces";
import { StepsFullContext, type StepsFull } from "@/pages/site/compose/stepFull";
import { StepReadingContext } from "@/pages/site/compose/stepReading";

import { sessionFacts, stepName } from "./sessionViewerCopy";
import { useDrawOrder } from "./useDrawOrder";

/** Every step open, with nothing to fold. */
export const ALL_OPEN: StepsFull = { isFull: () => true, toggle: () => undefined, all: true };
/** The measure a session is read on. */
export const READING_COLUMN = 760;
/** The space left over a step the reader goes to. */
const ABOVE = { phone: 12, desktop: 20 } as const;
/** From the top of the scroll: a step that starts above this is being read. */
const LINE = 80;
/** The room a step keeps until it is drawn. */
const ROOM = 240;
/** Scrolling keys, which are the reader's own. */
const KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

/** A place in a session: a step, and how far above the top of the screen it starts. */
export interface SessionPlace {
  id: string;
  by: number;
}

export interface SessionScrollHandle {
  /** Go to a step. It glides, unless the reader has asked for less motion; its region has the focus once it is there. */
  go: (id: string) => void;
  /** Where the reader is now. */
  place: () => SessionPlace | null;
  focus: () => void;
}

export interface SessionScrollProps {
  session: Pick<ReadSession, "tool" | "harness" | "model" | "steps"> & { /** What it is called. */ name: string };
  view: ReaderBuildView;
  build: { id: string | null; slug: string | null; title?: string | null };
  phone: boolean;
  /** The step to open at, or the place to come back to. Absent: the top. */
  start?: string | SessionPlace | null;
  /** The step being read, by its place in the session. */
  onReading?: (at: number) => void;
  /** Under the session's head (what a copy kept). */
  before?: ReactNode;
  /** RP-08: a step's number opens it in the step viewer. Absent (a copy): the number is a number. It has to stay the same from one drawing to the next. */
  onOpenStep?: (id: string, from: HTMLElement) => void;
  /** Under a step (RP-08: its own Comment and Repost). The same goes for this. */
  under?: (entry: ReaderStep) => ReactNode;
  /** After the last step. */
  after?: ReactNode;
  testId: string;
  ref?: Ref<SessionScrollHandle>;
}

const words = (size: number, line: number, color: string, weight = 400): CSSProperties => ({ margin: 0, fontFamily: FIGTREE, fontSize: size, lineHeight: `${line}px`, fontWeight: weight, color, overflowWrap: "anywhere" });

/** One step's tile. It is drawn once: the ones drawn after it, and what stands under it, leave it alone. */
const Tile = memo(function Tile({ id, build, view, phone }: { id: string; build: SessionScrollProps["build"]; view: ReaderBuildView; phone: boolean }) {
  const piece = useMemo(() => ({ kind: "step", id }) as const, [id]);
  return <PieceView piece={piece} build={build} reader={view} phone={phone} noLink testId="session-step" />;
});

export function SessionScroll({ session, view, build, phone, start = null, onReading, onOpenStep, before, under, after, testId, ref }: SessionScrollProps) {
  const { steps } = session;
  const box = useRef<HTMLDivElement | null>(null);
  const column = useRef<HTMLDivElement | null>(null);
  const regions = useRef(new Map<string, HTMLElement>());
  const above = phone ? ABOVE.phone : ABOVE.desktop;
  const [opening] = useState<SessionPlace | null>(() => (typeof start === "string" ? { id: start, by: -above } : start));
  const first = useMemo(() => Math.max(0, steps.findIndex((entry) => entry.step.id === opening?.id)), [steps, opening]);
  const { drawn, ask } = useDrawOrder(steps.length, first);

  /** The step asked for, which is the one being read until the reader scrolls. */
  const asked = useRef<SessionPlace | null>(opening);
  /** Where our own scrolling left it: anywhere else, the reader has scrolled. */
  const left = useRef(0);
  const gliding = useRef(0);
  const reading = useRef(-1);
  const tell = useRef(onReading);
  tell.current = onReading;

  const list = useCallback(() => steps.flatMap((entry) => regions.current.get(entry.step.id) ?? []), [steps]);
  const topOf = (id: string): number | null => {
    const region = regions.current.get(id);
    return region && box.current ? region.getBoundingClientRect().top - box.current.getBoundingClientRect().top + box.current.scrollTop : null;
  };
  const scrollTo = (top: number) => {
    if (!box.current) return;
    box.current.scrollTop = top;
    left.current = box.current.scrollTop;
  };
  const look = useCallback(() => {
    const at = box.current;
    if (!at) return;
    const from = at.getBoundingClientRect().top;
    const held = asked.current ? steps.findIndex((entry) => entry.step.id === asked.current?.id) : -1;
    const now = held >= 0 ? held : readingAt({ tops: list().map((region) => region.getBoundingClientRect().top - from), line: LINE, scrollTop: at.scrollTop, height: at.clientHeight, total: at.scrollHeight });
    if (now === reading.current) return;
    reading.current = now;
    tell.current?.(now);
  }, [steps, list]);
  /** The reader's own hand: whatever we were doing stops. */
  const theirs = useCallback(() => {
    window.cancelAnimationFrame(gliding.current);
    gliding.current = 0;
    asked.current = null;
  }, []);
  /** Where the scroll has to be for what was asked for; nothing once the reader has scrolled, by whatever means. */
  const wanted = useCallback((): number | null => {
    const at = box.current;
    if (!at || !asked.current || gliding.current) return null;
    const { scrollTop: now, scrollHeight, clientHeight } = at;
    // Steps that turned out shorter than their room take the end of the scroll with them, which is nobody's scrolling.
    const cut = now < left.current && now >= scrollHeight - clientHeight - 1;
    if (Math.abs(now - left.current) > 2 && !cut) {
      asked.current = null;
      return null;
    }
    const top = topOf(asked.current.id);
    return top === null ? null : top + asked.current.by;
  }, []);

  /* Opened at a step or a place: it is there before the first paint, and stays there while what is after it is drawn. */
  useLayoutEffect(() => {
    const top = wanted();
    if (top !== null) scrollTo(top);
    look();
    // `drawn`: each time more of it is.
  }, [drawn, look, wanted]);

  useLayoutEffect(() => {
    const scroller = box.current;
    const content = column.current;
    if (!scroller || !content) return;
    return keepPlace({ scroller, content, marks: list, asked: wanted, onSettle: () => (left.current = scroller.scrollTop) });
  }, [list, wanted]);

  const go = useCallback(
    (id: string) => {
      const at = steps.findIndex((entry) => entry.step.id === id);
      if (at < 0) return;
      window.cancelAnimationFrame(gliding.current);
      asked.current = { id, by: -above };
      ask(at);
      look();
      const arrive = () => {
        gliding.current = 0;
        scrollTo((topOf(id) ?? 0) - above);
        regions.current.get(id)?.focus({ preventScroll: true });
      };
      if (noMotion()) return arrive();
      const began = performance.now();
      const from = box.current?.scrollTop ?? 0;
      const frame = (now: number) => {
        const share = Math.min(1, (now - began) / VIEWER_TIMING.slide);
        if (share === 1) return arrive();
        // Where the step is now, not where it was: the ones on the way may still be taking their height.
        const to = (topOf(id) ?? from) - above;
        scrollTo(from + (to - from) * (1 - (1 - share) ** 3));
        gliding.current = window.requestAnimationFrame(frame);
      };
      gliding.current = window.requestAnimationFrame(frame);
    },
    [steps, above, ask, look],
  );
  useLayoutEffect(() => () => window.cancelAnimationFrame(gliding.current), []);

  useImperativeHandle(
    ref,
    () => ({
      go,
      place: () => {
        const entry = steps[Math.max(0, reading.current)];
        const top = entry && topOf(entry.step.id);
        return typeof top === "number" && box.current ? { id: entry.step.id, by: box.current.scrollTop - top } : null;
      },
      focus: () => box.current?.focus({ preventScroll: true }),
    }),
    [go, steps],
  );

  const number = useMemo<StepNumberPress | null>(() => (onOpenStep ? { opens: (id) => steps.some((entry) => entry.step.id === id), onOpen: onOpenStep } : null), [onOpenStep, steps]);
  const facts = sessionFacts(session);
  return (
    <div
      ref={box}
      data-testid={testId}
      data-session-scroll=""
      tabIndex={-1}
      onScroll={() => {
        wanted();
        look();
      }}
      onWheel={theirs}
      onTouchMove={theirs}
      onKeyDown={(event) => {
        if (KEYS.has(event.key) && !(event.target as HTMLElement).closest("button, a, input, textarea")) theirs();
      }}
      style={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto", overflowX: "hidden", overscrollBehavior: "contain", outline: "none", padding: phone ? "8px 12px 24px" : "20px 40px 64px" }}
    >
      <div ref={column} style={{ maxWidth: READING_COLUMN, margin: "0 auto" }}>
        <div data-testid="session-about" style={{ display: "flex", alignItems: "center", gap: 12, padding: phone ? "4px 4px 16px" : "0 0 20px" }}>
          <ToolMark tool={session.tool} size={24} />
          <div style={{ minWidth: 0 }}>
            <h2 style={words(20, 26, t.text, 600)}>{session.name}</h2>
            {facts ? <p style={words(13, 18, t.label)}>{facts}</p> : null}
          </div>
        </div>
        {before}
        <StepsFullContext.Provider value={ALL_OPEN}>
          <StepReadingContext.Provider value={true}>
            <ReadingListContext.Provider value={true}>
              <StepNumberContext.Provider value={number}>
                {steps.map((entry, at) => (
                  <section
                    key={entry.step.id}
                    ref={(element) => {
                      if (element) regions.current.set(entry.step.id, element);
                      else regions.current.delete(entry.step.id);
                    }}
                    aria-label={stepName(entry.step.number, entry.title)}
                    data-read={entry.step.id}
                    tabIndex={-1}
                    style={{ marginBottom: phone ? 20 : 28, outline: "none", ...(drawn.has(at) ? null : { minHeight: ROOM }) }}
                  >
                    {drawn.has(at) ? (
                      <>
                        <Tile id={entry.step.id} build={build} view={view} phone={phone} />
                        {under?.(entry)}
                      </>
                    ) : null}
                  </section>
                ))}
              </StepNumberContext.Provider>
            </ReadingListContext.Provider>
          </StepReadingContext.Provider>
        </StepsFullContext.Provider>
        {after}
      </div>
    </div>
  );
}
