/* WD-07: the pieces the dataset window is drawn from, in the audit's proposed pictures (`design/reference/step-windows/proposed/
   dataset-builder-new.png` and `-edit.png`): a group with its heading, the four ways to give a source as cards, the file's line, the
   fields as rows of name and type, the sample as a table that scrolls sideways, the switch that publishes it, and a row of "Rebuild
   and reuse" that opens its own field in place. Every colour, size and radius is a token or a recipe from `modalRecipes.tsx`; the
   dialog files set no style of their own (CA-15b). */

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { DATASET_READER_COPY, datasetReaderOf } from "@/lib/build/datasetReader";
import type { DatasetFacts } from "@/lib/build/sourceTiles";
import { sampleCells } from "@/lib/build/workedOut";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { hoverFill } from "@/lib/theme/refinedControl";
import { r } from "@/lib/theme/radius";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE, textStep } from "@/lib/theme/type";

import { useHideControl } from "./HideOptional";
import { FACT_KEY, HINT, SECTION_TITLE, TextLink, useModalInset } from "./modalRecipes";

const face = (px: number, weight: 400 | 500, color: string, line: number): CSSProperties => ({ fontFamily: FIGTREE, fontSize: px, fontWeight: weight, lineHeight: `${line}px`, color });

/** A group of the window: its heading at 17/500, then its content 12 apart, a group 24 from the next. */
export function DatasetGroup({ title, tag, children, testId }: { title: string; tag?: ReactNode; children: ReactNode; testId?: string }) {
  const inset = useModalInset();
  const id = useId();
  return (
    <section aria-labelledby={id} data-testid={testId} style={{ display: "flex", flexDirection: "column", gap: space[3], padding: `${space[4]}px ${inset}px ${space[2]}px`, minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: space[2], minWidth: 0 }}>
        <h3 id={id} data-section-head="" style={{ ...SECTION_TITLE, flexGrow: 1 }}>
          {title}
        </h3>
        {tag}
      </div>
      {children}
    </section>
  );
}

/** A field's label above it (13/500), with what is said of the value at the right. */
export function FieldLabelLine({ label, htmlFor, aside }: { label: string; htmlFor?: string; aside?: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: space[2], minWidth: 0 }}>
      {htmlFor ? (
        <label htmlFor={htmlFor} style={{ ...face(textStep.meta, 500, t.text2, 20), flexGrow: 1 }}>
          {label}
        </label>
      ) : (
        <span style={{ ...face(textStep.meta, 500, t.text2, 20), flexGrow: 1 }}>{label}</span>
      )}
      {aside ? <span style={face(textStep.meta, 400, t.label, 20)}>{aside}</span> : null}
    </div>
  );
}

/** A group of fields 8 apart: a label, then its control. `main` marks the window's main input, which takes focus when it opens. */
export function Stack({ children, main = false, testId }: { children: ReactNode; main?: boolean; testId?: string }) {
  return (
    <div data-main-input={main ? "" : undefined} data-testid={testId} style={{ display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 }}>
      {children}
    </div>
  );
}

/** A line of plain words under a control. */
export function Note({ children, testId }: { children: ReactNode; testId?: string }) {
  return (
    <p data-testid={testId} style={{ margin: 0, ...HINT, lineHeight: "20px" }}>
      {children}
    </p>
  );
}

/** The window's body text: what is said when there is nothing to show yet. */
export function Plain({ children, testId }: { children: ReactNode; testId?: string }) {
  return (
    <p data-testid={testId} style={{ margin: 0, ...face(textStep.body, 400, t.text2, 22) }}>
      {children}
    </p>
  );
}

/* ── the four ways to give a source (adding) ── */

export interface SourceCardItem<V extends string> {
  value: V;
  label: string;
  line: string;
}

/** One choice from four as cards, two by two: a radio group, the arrows move the choice. The chosen card is on `--control` with the accent ring. */
export function SourceCards<V extends string>({ label, items, value, onChange }: { label: string; items: readonly SourceCardItem<V>[]; value: V | null; onChange: (value: V) => void }) {
  const stop = items.some((item) => item.value === value) ? value : items[0]?.value;
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const from = Math.max(0, items.findIndex((item) => item.value === value));
    const to = (from + step + items.length) % items.length;
    onChange(items[to].value);
    event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[to]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} data-testid="source-cards" onKeyDown={onKeyDown} style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: space[2], minWidth: 0, padding: 4, margin: -4 }}>
      {items.map((item) => (
        <SourceCard key={item.value} item={item} current={item.value === value} tabStop={item.value === stop} onPick={() => onChange(item.value)} />
      ))}
    </div>
  );
}

function SourceCard<V extends string>({ item, current, tabStop, onPick }: { item: SourceCardItem<V>; current: boolean; tabStop: boolean; onPick: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>({});
  return (
    <button
      type="button"
      role="radio"
      aria-checked={current}
      tabIndex={tabStop ? 0 : -1}
      onClick={onPick}
      data-testid="source-card"
      {...handlers}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: 2,
        boxSizing: "border-box",
        padding: "12px 14px",
        border: 0,
        borderRadius: r.control,
        textAlign: "left",
        background: current ? t.control : state.hovered ? hoverFill(t.module) : t.module,
        boxShadow: current ? `0 0 0 2px ${t.window}, 0 0 0 4px ${t.brandAccent}` : `inset 0 0 0 1px ${t.fieldEdge}`,
        cursor: "pointer",
        ...ring(state.focusVisible),
      }}
    >
      <span style={face(textStep.body, 500, t.text, 20)}>{item.label}</span>
      <span style={face(textStep.meta, 400, t.label, 17)}>{item.line}</span>
    </button>
  );
}

/* ── the source's detail ── */

/** The file or the earlier step's file: its name and size in mono, with Change at the right. */
export function SourceLine({ text, action, phone }: { text: string; action: ReactNode; phone: boolean }) {
  return (
    <div data-testid="dataset-source-line" style={{ display: "flex", alignItems: "center", gap: space[3], minWidth: 0, minHeight: phone ? size.touch : size.control + space[2], boxSizing: "border-box", padding: `0 ${space[3]}px`, borderRadius: r.control, background: t.recess }}>
      <span style={{ ...face(textStep.meta, 400, t.text, 20), fontFamily: DM_MONO, flexGrow: 1, minWidth: 0, overflowWrap: "anywhere" }}>{text}</span>
      <span style={{ display: "inline-flex", alignItems: "center", flexShrink: 0 }}>{action}</span>
    </div>
  );
}

/** "Change" as a link that opens the file picker. The file is read here; it is never uploaded. */
export function ChangeFile({ label, inputLabel, onFiles, phone, testId }: { label: string; inputLabel: string; onFiles: (files: FileList | null) => void; phone: boolean; testId?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <TextLink phone={phone} onClick={() => input.current?.click()}>
        {label}
      </TextLink>
      <input
        ref={input}
        data-testid={testId}
        type="file"
        hidden
        aria-label={inputLabel}
        onChange={(event) => {
          onFiles(event.target.files);
          event.target.value = "";
        }}
      />
    </>
  );
}

/** "Read from the file": the small outlined tag beside what the browser worked out. */
export function ReadTag({ children }: { children: ReactNode }) {
  return (
    <span data-testid="read-from-file" style={{ display: "inline-flex", alignItems: "center", flexShrink: 0, height: size.tag, boxSizing: "border-box", padding: `0 ${space[2]}px`, borderRadius: r.chip, boxShadow: `inset 0 0 0 1px ${t.fieldEdge}`, whiteSpace: "nowrap", ...face(textStep.meta, 400, t.text2, 20) }}>
      {children}
    </span>
  );
}

/* ── structure ── */

/** "CSV · 240 tickets · 4 fields": the structure's one line at 17/500. */
export function StructureLine({ children, tag }: { children: ReactNode; tag?: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", columnGap: space[2], rowGap: space[1], minWidth: 0 }}>
      <p data-testid="structure-line" style={{ margin: 0, ...face(textStep.section, 500, t.text, 24) }}>
        {children}
      </p>
      {tag}
    </div>
  );
}

/** The fields as rows of name (mono) at the left and type at the right. A field with no type shows only its name. */
export function FieldRows({ names, types }: { names: readonly string[]; types: readonly string[] }) {
  return (
    <ul data-testid="dataset-fields" style={{ listStyle: "none", margin: 0, padding: 0, minWidth: 0 }}>
      {names.map((name, at) => (
        <li key={`${at}:${name}`} style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: space[3], padding: `${space[2]}px 0`, minWidth: 0, borderTop: `1px solid ${t.hairline}` }}>
          <span style={{ ...face(textStep.meta, 400, t.text, 20), fontFamily: DM_MONO, minWidth: 0, overflowWrap: "anywhere" }}>{name}</span>
          {types[at] ? <span style={{ ...face(textStep.meta, 400, t.label, 20), flexShrink: 0 }}>{types[at]}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** RP-07: the sample as its window shows it, on a tile that is read whole: the rows, or that they weren't published. */
export function DatasetSample({ facts }: { facts: DatasetFacts }) {
  const model = datasetReaderOf(facts);
  if (model.sample) return <SampleTable headers={model.fields.names} rows={model.sample.map(sampleCells)} />;
  return model.sampleHidden ? <span data-testid="sample-hidden" style={face(textStep.meta, 400, t.label, 20)}>{DATASET_READER_COPY.sampleHidden}</span> : null;
}

/** The sample as a table with its headers; a cell never wraps, so the table scrolls sideways (audit B-01). */
export function SampleTable({ headers, rows }: { headers: readonly string[]; rows: readonly (readonly string[])[] }) {
  /* WD-15 (A-20): column names are identifiers, so they stay mono; the values are the builder's words and numbers, so they are not. */
  const cell: CSSProperties = { ...face(textStep.meta, 400, t.text, 20), whiteSpace: "nowrap", textAlign: "left", padding: `${space[1]}px ${space[3]}px`, verticalAlign: "top" };
  return (
    <div data-testid="dataset-sample" tabIndex={0} role="region" aria-label="Sample rows" style={{ overflowX: "auto", maxWidth: "100%", borderRadius: r.control, background: t.recess, ...ring(false) }}>
      <table style={{ borderCollapse: "collapse", minWidth: "100%" }}>
        {headers.length > 0 ? (
          <thead>
            <tr>
              {headers.map((header, at) => (
                <th key={`${at}:${header}`} scope="col" style={{ ...cell, fontFamily: DM_MONO, color: t.label, fontWeight: 400, borderBottom: `1px solid ${t.hairline}` }}>
                  {header}
                </th>
              ))}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {rows.map((row, at) => (
            <tr key={at} style={at > 0 ? { borderTop: `1px solid ${t.hairline}` } : undefined}>
              {row.map((value, column) => (
                <td key={column} style={cell}>
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** "Publish these 3 rows · off": a switch, then what it does. The track is `--r-control` and the thumb a circle, as the site's switch. */
export function PublishSwitch({ checked, onChange, label }: { checked: boolean; onChange: (on: boolean) => void; label: string }) {
  const id = useId();
  const { state, handlers } = useInteractive<HTMLButtonElement>({});
  return (
    <div style={{ display: "flex", alignItems: "center", gap: space[3], minHeight: size.control }}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        data-testid="publish-sample"
        onClick={() => onChange(!checked)}
        {...handlers}
        style={{ appearance: "none", position: "relative", flexShrink: 0, width: 36, height: 20, padding: 0, borderRadius: r.control, border: `1px solid ${checked ? t.brandAccent : t.label}`, background: checked ? t.brandAccent : t.control, cursor: "pointer", ...ring(state.focusVisible) }}
      >
        <span aria-hidden="true" style={{ position: "absolute", top: 2, left: checked ? 18 : 2, width: 14, height: 14, borderRadius: r.full, background: checked ? t.onBrandAccent : t.label }} />
      </button>
      <span style={face(textStep.meta, 400, t.text2, 20)}>{label}</span>
    </div>
  );
}

/* ── rebuild and reuse ── */

export interface RebuildRowProps {
  label: string;
  /** What the fact holds, or the state's words. */
  value: string;
  /** The row shows a state (Not recorded, Unknown, Not applicable, Not shared) rather than a value: it reads in `--label`. */
  stated: boolean;
  open: boolean;
  onToggle: () => void;
  first?: boolean;
  /** The field and the state menu, drawn under the row while it is open. */
  children: ReactNode;
}

/** A row of key and value with a chevron; it opens its own field in place. */
export function RebuildRow({ label, value, stated, open, onToggle, first: _first = false, children }: RebuildRowProps) {
  const { state, handlers } = useInteractive<HTMLButtonElement>({});
  const body = useId();
  /* WD-10: Hide, laid over the row's right side left of the chevron (a button cannot sit inside the row's own button), while the
     fact is Not recorded. Each row closes with its own rule, so the rows can change places and no rule is doubled or missing. */
  const hide = useHideControl();
  return (
    <div data-testid="rebuild-row" data-open={open || undefined} style={{ position: "relative", minWidth: 0, borderBottom: `1px solid ${t.hairline}` }}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={body}
        onClick={onToggle}
        {...handlers}
        style={{ appearance: "none", border: 0, margin: 0, width: "100%", boxSizing: "border-box", display: "grid", gridTemplateColumns: `${FACT_KEY}px minmax(0, 1fr) auto`, alignItems: "baseline", columnGap: space[3], padding: `${space[2]}px 0`, background: state.hovered ? hoverFill() : "transparent", textAlign: "left", cursor: "pointer", color: "inherit", ...ring(state.focusVisible) }}
      >
        <span style={face(textStep.meta, 500, t.text2, 20)}>{label}</span>
        <span data-testid="rebuild-value" style={{ ...face(textStep.body, 400, stated ? t.label : t.text, 20), overflowWrap: "anywhere", minWidth: 0 }}>
          {value}
        </span>
        <span aria-hidden="true" style={{ display: "inline-flex", color: t.label, transform: open ? "rotate(90deg)" : "none" }}>
          <Glyph name="chev" size={size.icon} />
        </span>
      </button>
      {hide ? <span style={{ position: "absolute", right: 28, top: space[2], zIndex: 1 }}>{hide}</span> : null}
      {open ? (
        <div id={body} data-testid="rebuild-field" style={{ display: "flex", flexDirection: "column", gap: space[3], padding: `${space[1]}px 0 ${space[3]}px`, minWidth: 0 }}>
          {children}
        </div>
      ) : null}
    </div>
  );
}

/** The rows' own list: no markers, no gap. */
export function RebuildList({ children }: { children: ReactNode }) {
  return (
    <div data-testid="rebuild-rows" style={{ display: "flex", flexDirection: "column", minWidth: 0, borderTop: `1px solid ${t.hairline}` }}>
      {children}
    </div>
  );
}

/** Which one row is open: opening one closes the other, and a second press closes it. */
export function useOpenRow<K extends string>(): [K | null, (key: K) => void] {
  const [open, setOpen] = useState<K | null>(null);
  return [open, (key) => setOpen((now) => (now === key ? null : key))];
}
