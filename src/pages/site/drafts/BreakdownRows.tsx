/* RE-08: a breakdown in progress, a row among the drafts: its title, the tool, its counts, when it was last worked on. */
import { PhoneRow } from "@/components/phone/PhoneRow";
import { Glyph } from "@/components/brand/Glyph";
import { useIsPhone } from "@/components/shell/useMinWidth";
import type { BreakdownRow } from "@/lib/breakdown/breakdowns";
import { PageLink } from "@/lib/routing/PageLink";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";

import { ROW } from "./DraftsFrame";
import { plural, rowCounts } from "./breakdownWords";
import { agoWords } from "./hubModel";

export const BREAKDOWN_START = "Make a build from something finished";

/** "1 draft · 1 breakdown": the page's fact, once one is in progress. */
export const startLine = (drafts: string, breakdowns: number): string => (breakdowns > 0 ? `${drafts} · ${plural(breakdowns, "breakdown")}` : drafts);

/** "Claude Code · 214 details · 6 questions · 2 h ago". */
export function rowLine(row: BreakdownRow, now: number): string {
  return [row.tool, rowCounts.details(row.details), row.questions > 0 ? rowCounts.questions(row.questions) : null, agoWords(row.workedAt, now)].filter(Boolean).join(" · ");
}

export function BreakdownListRow({ row, now }: { row: BreakdownRow; now: number }) {
  const phone = useIsPhone();
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  const to = `/drafts?breakdown=${row.id}`;
  if (phone) {
    return (
      <li style={{ listStyle: "none" }}>
        <PhoneRow work monoLine data-testid="breakdown-row" to={to} title={row.title} line={rowLine(row, now)} trail={{ kind: "chevron" }} />
      </li>
    );
  }
  return (
    <li style={{ listStyle: "none", padding: "0 8px" }}>
      <PageLink
        to={to}
        data-testid="breakdown-row"
        {...handlers}
        style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 16px", columnGap: 16, alignItems: "center", minHeight: ROW, padding: "0 8px", borderRadius: r.card, background: state.hovered ? t.module : "transparent", textDecoration: "none", color: t.text, boxSizing: "border-box", ...ring(state.focusVisible) }}
      >
        <span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
          <span style={{ fontSize: 15, fontWeight: 600, lineHeight: "20px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{row.title}</span>
          <span style={{ fontSize: 13, lineHeight: "16px", color: t.label }}>{rowLine(row, now)}</span>
        </span>
        <span aria-hidden="true" style={{ display: "inline-flex", color: t.label }}>
          <Glyph name="chev" size={16} />
        </span>
      </PageLink>
    </li>
  );
}
