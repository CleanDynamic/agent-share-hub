/* RP-07: a session read whole. A step shown in full (`stepFull.tsx`) still leaves out some of what it holds: a command shows two lines of
   what it printed, a plan its first two items, a code step no code, a dataset no sample. In the session reader there is nowhere else to
   look, so the reader says it is reading (`StepReadingContext`) and each tile shows the rest. Nobody else sets it.

   A long text is folded in one way (`LongLines`): up to 200 lines whole, and past that its first 40 and its last 20, with how many stand
   between them. Show all opens it for the visit. A long line scrolls sideways inside it, and never takes the page with it. */

import { createContext, useContext, useMemo, useRef, useState, type CSSProperties } from "react";

import { COMMAND_COPY, foldLines, outputLinesOf } from "@/lib/build/commandFacts";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE, textStep } from "@/lib/theme/type";

import { TextLink } from "./modalRecipes";

export const StepReadingContext = createContext(false);
/** Whether the tile this is drawn in is being read whole. */
export const useStepReading = (): boolean => useContext(StepReadingContext);

/** The words a tile says only when it is read whole: its window's own. */
export const STEP_READING_COPY = { onFail: "Failure notes" } as const;

/** A text of this many lines or fewer is shown whole. */
export const READING_WHOLE = 200;
export const READING_HEAD = 40;
export const READING_TAIL = 20;
/** The line that says what is folded: tall enough to press on a phone, and the same height beside the numbers. */
const FOLD = 46;

const MONO: CSSProperties = { margin: 0, fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "18px" };
const numbers = (from: number, count: number) => Array.from({ length: count }, (_, at) => from + at).join("\n");

export function LongLines({ text, label, numbered = false, testId }: { text: string; label: string; /** Code has its line numbers; what a command printed has none. */ numbered?: boolean; testId?: string }) {
  const [all, setAll] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const { state, handlers } = useInteractive<HTMLDivElement>();
  const lines = useMemo(() => outputLinesOf(text), [text]);
  const { head, folded, tail } = useMemo(() => (all ? { head: lines, folded: 0, tail: [] } : foldLines(lines, READING_HEAD, READING_TAIL, READING_WHOLE)), [all, lines]);
  if (lines.length === 0) return null;
  const gutter: CSSProperties = { ...MONO, whiteSpace: "pre", textAlign: "right", padding: `0 ${space[2]}px 0 ${space[3]}px`, color: t.label, fontVariantNumeric: "tabular-nums" };
  const rule: CSSProperties = { borderTop: `1px dashed ${t.segOnBorder}`, borderBottom: `1px dashed ${t.segOnBorder}`, boxSizing: "border-box", height: FOLD };
  return (
    <div data-testid={testId} data-long-lines={lines.length} style={{ display: "grid", gridTemplateColumns: numbered ? "auto minmax(0, 1fr)" : "minmax(0, 1fr)", background: t.well, border: `1px solid ${t.wellBorder}`, borderRadius: r.card, boxShadow: t.wellShadow, padding: `${space[2]}px 0`, minWidth: 0 }}>
      {numbered ? (
        <div aria-hidden="true" data-testid="long-lines-numbers" style={{ borderRight: `1px solid ${t.hairline}`, userSelect: "none" }}>
          <div style={gutter}>{numbers(1, head.length)}</div>
          {folded > 0 ? <div style={rule} /> : null}
          {folded > 0 ? <div style={gutter}>{numbers(head.length + folded + 1, tail.length)}</div> : null}
        </div>
      ) : null}
      <div ref={box} role="region" aria-label={label} tabIndex={0} {...handlers} style={{ overflowX: "auto", overflowY: "hidden", minWidth: 0, outline: "none", borderRadius: r.control, ...ring(state.focusVisible) }}>
        <pre data-testid="long-lines-head" style={{ ...MONO, width: "max-content", minWidth: "100%", boxSizing: "border-box", padding: `0 ${space[3]}px`, color: t.text }}>
          {head.join("\n")}
        </pre>
        {folded > 0 ? (
          <div onClick={(event) => event.stopPropagation()} style={{ ...rule, position: "sticky", left: 0, display: "flex", alignItems: "center", gap: space[3], padding: `0 ${space[3]}px`, fontFamily: FIGTREE, fontSize: textStep.meta, lineHeight: "18px", color: t.label }}>
            <span data-testid="long-lines-folded">{COMMAND_COPY.foldedHere(folded)}</span>
            <TextLink
              phone
              onClick={() => {
                setAll(true);
                // The button goes with the fold, so the lines take its place for the keyboard.
                box.current?.focus({ preventScroll: true });
              }}
            >
              {COMMAND_COPY.showAll}
            </TextLink>
          </div>
        ) : null}
        {folded > 0 ? (
          <pre data-testid="long-lines-tail" style={{ ...MONO, width: "max-content", minWidth: "100%", boxSizing: "border-box", padding: `0 ${space[3]}px`, color: t.text }}>
            {tail.join("\n")}
          </pre>
        ) : null}
      </div>
    </div>
  );
}
