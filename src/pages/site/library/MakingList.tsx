/* RE-12: builds you're making, above what is saved (`design/reference/your-ai/pictures/09-builds-youre-making.jpg`). Pure: typed props.
   `MakingList` is the section over the saved things; `MakingPanel` is the selected one, in the side panel on a desktop and a page of its
   own on a phone. Nobody making anything: neither is drawn. */
import type { CSSProperties, ReactNode } from "react";

import { Button } from "@/components/brand/Button";
import { PHONE_MARGIN } from "@/components/shell/chromeSize";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { LibraryControl, LibraryTextButton, ROW_HEIGHT } from "./LibraryFrame";
import { MAKING_COPY, type MakingLine, type MakingPanelFacts } from "./makingModel";

const small: CSSProperties = { fontFamily: FIGTREE, fontSize: 13, lineHeight: "20px", color: t.label };
const HEAD: CSSProperties = { margin: 0, fontFamily: FIGTREE, fontSize: 20, fontWeight: 600, lineHeight: "24px", color: t.text };
const ellipsis: CSSProperties = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };

export interface MakingListProps {
  rows: readonly MakingLine[];
  /** The one whose panel is open. */
  selected: string | null;
  onSelect: (id: string) => void;
  /** The row's one action: Carry on, or Post your version of a finished one. Null draws none (the build can't be opened). */
  action: (row: MakingLine, primary: boolean) => ReactNode;
}

function MakingItem({ row, selected, onSelect, children }: { row: MakingLine; selected: boolean; onSelect: () => void; children: ReactNode }) {
  const phone = useIsPhone();
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <li
      data-testid="making-row"
      style={{ listStyle: "none", display: "flex", flexWrap: phone ? "wrap" : "nowrap", alignItems: "center", gap: phone ? 8 : 12, minHeight: ROW_HEIGHT, padding: phone ? `8px ${PHONE_MARGIN}px` : "8px 12px", borderRadius: phone ? 0 : r.card, background: selected && !phone ? t.module : "transparent" }}
    >
      <button
        type="button"
        aria-label={MAKING_COPY.show(row.title)}
        aria-pressed={phone ? undefined : selected}
        onClick={onSelect}
        {...handlers}
        style={{ flex: phone ? "1 1 100%" : "1 1 0", minWidth: 0, minHeight: 44, padding: 0, border: 0, background: "transparent", textAlign: "left", cursor: "pointer", borderRadius: r.control, fontFamily: FIGTREE, ...ring(state.focusVisible) }}
      >
        <span style={{ display: "block", fontSize: 15, fontWeight: 600, lineHeight: "20px", color: t.text, ...ellipsis }}>{row.title}</span>
        <span style={{ ...small, display: "block", ...ellipsis }}>{row.line}</span>
      </button>
      <span style={{ ...small, color: t.text2, whiteSpace: "nowrap", flexGrow: phone ? 1 : 0 }}>{row.place}</span>
      {children}
    </li>
  );
}

export function MakingList({ rows, selected, onSelect, action }: MakingListProps) {
  const phone = useIsPhone();
  if (rows.length === 0) return null;
  const first = rows.find((row) => row.served && !row.finished)?.id;
  return (
    <section aria-label={MAKING_COPY.heading(rows.length)} data-testid="library-making" style={{ marginBottom: 32 }}>
      <div style={phone ? { padding: `0 ${PHONE_MARGIN}px` } : undefined}>
        <h2 style={HEAD}>{MAKING_COPY.heading(rows.length)}</h2>
        <p style={{ ...small, margin: 0 }}>{MAKING_COPY.private}</p>
      </div>
      <ul style={{ listStyle: "none", margin: "8px 0 0", padding: 0, display: "flex", flexDirection: "column", gap: 4 }}>
        {rows.map((row) => (
          <MakingItem key={row.id} row={row} selected={row.id === selected} onSelect={() => onSelect(row.id)}>
            {action(row, row.id === first)}
          </MakingItem>
        ))}
      </ul>
    </section>
  );
}

function Facts({ title, lines }: { title: string; lines: readonly string[] }) {
  const phone = useIsPhone();
  return (
    <section style={{ padding: 16, borderRadius: phone ? 12 : r.card, background: phone ? t.surface : t.module }}>
      <h3 style={{ margin: 0, fontFamily: FIGTREE, fontSize: 15, fontWeight: 600, lineHeight: "20px", color: t.text }}>{title}</h3>
      {lines.length > 0 ? (
        <ul style={{ listStyle: "none", margin: "4px 0 0", padding: 0 }}>
          {lines.map((line, at) => (
            <li key={`${at}:${line}`} style={{ ...small, color: t.text2, overflowWrap: "anywhere" }}>
              {line}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export interface MakingPanelProps {
  facts: MakingPanelFacts;
  /** The build's own page. */
  buildHref: string | null;
  onPutAway: () => void;
  onCopyStep: (at: number) => void;
  /** On a phone the panel is a page: its Carry on, and the way back. */
  action?: ReactNode;
  onBack?: () => void;
  busy?: boolean;
}

export function MakingPanel({ facts, buildHref, onPutAway, onCopyStep, action, onBack, busy }: MakingPanelProps) {
  return (
    <section aria-label={MAKING_COPY.panel(facts.name)} data-testid="making-panel" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {onBack ? (
        <div style={{ marginLeft: -4 }}>
          <Button variant="ghost" size={44} onClick={onBack}>
            {MAKING_COPY.back}
          </Button>
        </div>
      ) : null}
      <div>
        {onBack ? <p style={{ ...small, margin: 0 }}>{facts.name}</p> : null}
        <h2 style={HEAD}>{facts.title}</h2>
        {facts.line ? <p style={{ ...small, margin: 0, overflowWrap: "anywhere" }}>{facts.line}</p> : null}
      </div>
      {facts.gone ? <p style={{ ...small, color: t.text2, margin: 0 }}>{facts.gone}</p> : null}
      {facts.buildChanged ? (
        <div>
          <p style={{ ...small, color: t.text2, margin: "0 0 8px" }}>{facts.buildChanged}</p>
          {buildHref ? <LibraryControl href={buildHref}>{MAKING_COPY.look}</LibraryControl> : null}
        </div>
      ) : null}
      {facts.changed ? <Facts {...facts.changed} /> : null}
      {facts.done ? <Facts {...facts.done} /> : null}
      {facts.reached.length > 0 ? (
        <section>
          <h3 style={{ margin: 0, fontFamily: FIGTREE, fontSize: 15, fontWeight: 600, lineHeight: "20px", color: t.text }}>{MAKING_COPY.reached}</h3>
          <ul style={{ listStyle: "none", margin: "4px 0 0", padding: 0 }}>
            {facts.reached.map((step) => (
              <li key={step.at} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 44 }}>
                <span style={{ ...small, color: t.text2, minWidth: 0, ...ellipsis }}>{step.title}</span>
                <LibraryControl onClick={() => onCopyStep(step.at)} aria-label={MAKING_COPY.copyStep(step.title)}>
                  Copy
                </LibraryControl>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {action}
      <div>
        <LibraryTextButton onClick={busy ? () => undefined : onPutAway}>{MAKING_COPY.putAway}</LibraryTextButton>
      </div>
    </section>
  );
}
