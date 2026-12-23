/* CS-02 — Details on the build page, from 1024 wide: the step the reader selected, as `09-build-page-widths.png` draws it.

   Kind line ("Step 4 · Prompt"), the title, the key words, a few facts (harness, model, what it uses), and "Open Step 4",
   which opens the step's window (the same as Enter or a double click on the tile). Below 1024 it is not drawn: a click opens
   the window straight away. Everything else about a step is read in its window (CS-04). */

import type { CSSProperties } from "react";

import { Button } from "@/components/brand/Button";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";

import { modelOf, stepHead } from "./BuildSteps";
import type { ReaderStep } from "@/lib/build/readerSteps";
import { windowEyebrowOf, windowKindOf } from "@/lib/build/windowPlace";
import type { BuildStepsView } from "./buildModel";
import { useSharedSelection } from "./readerSelection";

export const READER_DETAILS_COPY = {
  label: "Details",
  empty: "Select a step to see its details",
  open: (number: string) => (number ? (number.includes(".") ? `Open ${number}` : `Open Step ${number}`) : "Open step"),
  /** TR-09: a piece whose producing step was not recorded has no number and is no step: "Open code". */
  openPiece: (kind: string) => `Open ${kind.toLowerCase()}`,
  harness: "Harness",
  model: "Model",
  uses: "Inputs",
} as const;

const text = (px: number, weight: 400 | 500 | 600, color: string, extra: CSSProperties = {}): CSSProperties => ({ fontFamily: FIGTREE, fontSize: px, fontWeight: weight, lineHeight: "normal", color, margin: 0, ...extra });

function find(steps: readonly ReaderStep[], id: string): ReaderStep | null {
  for (const entry of steps) {
    if (entry.step.id === id) return entry;
    const inside = find(entry.children, id) ?? find(entry.sentWith, id);
    if (inside) return inside;
  }
  return null;
}

export function ReaderDetails({ steps }: { steps: BuildStepsView }) {
  const shared = useSharedSelection();
  /* TR-03: a piece a step brought back is selected and shown as a step is. */
  const entry = shared?.selectedId ? (find(steps.steps, shared.selectedId) ?? find((steps.made ?? []).map((piece) => piece.entry), shared.selectedId)) : null;
  if (!shared) return null;
  if (!entry) {
    return (
      <section aria-label={READER_DETAILS_COPY.label} data-testid="reader-details" data-empty="">
        <p style={text(13, 400, t.label)}>{READER_DETAILS_COPY.empty}</p>
      </section>
    );
  }
  const { step } = entry;
  const head = stepHead(step);
  const facts = [
    [READER_DETAILS_COPY.harness, (entry.chat?.kind === "new" ? entry.chat.tool : null) ?? step.tool ?? ""],
    // SW-06a P1: a prompt in a session reads the model it ran on through `effectiveSettings`.
    [READER_DETAILS_COPY.model, entry.model ?? modelOf(step)],
    [READER_DETAILS_COPY.uses, entry.uses.join(", ")],
  ].filter(([, value]) => value);
  return (
    <section aria-label={READER_DETAILS_COPY.label} data-testid="reader-details" data-step={step.id} style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
      <p style={text(12, 400, t.label)}>{step.makerUnknown ? windowEyebrowOf(step) : head.label}</p>
      <h3 style={text(17, 600, t.text, { overflowWrap: "anywhere", ...(step.command && step.command.line === entry.title ? { fontFamily: DM_MONO, fontWeight: 400 } : null) })}>{entry.title}</h3>
      {/* TR-05: a command is its own title, so it is not said again under it. */}
      {step.text && !(step.command && step.text === entry.title) ? <p style={text(13.5, 400, t.text2, { lineHeight: "20px", overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 5, WebkitBoxOrient: "vertical", overflow: "hidden" })}>{step.text}</p> : null}
      {facts.length > 0 ? (
        <dl style={{ margin: 0, display: "flex", flexDirection: "column", gap: 6 }}>
          {facts.map(([label, value]) => (
            <div key={label} style={{ display: "flex", justifyContent: "space-between", gap: 12, ...text(12.5, 400, t.text2) }}>
              <dt style={{ color: t.label }}>{label}</dt>
              <dd style={{ margin: 0, textAlign: "right", overflowWrap: "anywhere" }}>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <Button variant="secondary" size={32} fontSize={13} onClick={() => shared.requestOpen(step.id)}>
        {step.makerUnknown ? READER_DETAILS_COPY.openPiece(windowKindOf(step)) : READER_DETAILS_COPY.open(step.number)}
      </Button>
    </section>
  );
}
