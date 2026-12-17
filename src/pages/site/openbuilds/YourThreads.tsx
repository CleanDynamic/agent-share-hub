/* CM-09 Part 2: the landing page's right column (and Home's open-work panel): Your threads, then Waiting for a first reply.

   PURE: rows in. Your threads: each row an 8px accent dot when there are unseen replies, the title 15/22 500, "<why> · <age>" 13
   `--label`, then "n new replies · Continue reading" 13 500 in the accent when there are any; rows split by the line colour;
   "Notifications" as a text link at the foot. Waiting for a first reply: its lead line, then each post with its kind, space and
   age. Neither is drawn before the CM-09 migration is applied (the page passes no threads). */

import type { CSSProperties, ReactNode } from "react";

import { SectionHead } from "@/components/vision/SectionHead";
import { PageLink as Link } from "@/lib/routing/PageLink";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { THREADS_COPY, type ThreadRow, type WaitingRow } from "./yourThreads";

const words = (size: 13 | 15, color: string, extra: CSSProperties = {}): CSSProperties => ({ margin: 0, fontFamily: FIGTREE, fontSize: size, lineHeight: size === 15 ? "22px" : "20px", color, ...extra });

/** A row that goes to its post: 12 above and below, 16 at the sides, the line colour between rows, a Card fill under a fine pointer. */
function RowLink({ to, first, testId, children }: { to: string; first: boolean; testId: string; children: ReactNode }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  return (
    <Link
      to={to}
      data-testid={testId}
      {...handlers}
      style={{ position: "relative", display: "block", padding: "12px 16px", borderTop: first ? undefined : `1px solid ${t.line}`, background: state.hovered ? t.module : "transparent", color: t.text, textDecoration: "none", ...ring(state.focusVisible) }}
    >
      {children}
    </Link>
  );
}

function ThreadLine({ row, first }: { row: ThreadRow; first: boolean }) {
  return (
    <RowLink to={row.to} first={first} testId="your-thread">
      {/* The dot sits in the row's left padding, so every title starts on the same edge. */}
      {row.unseen ? <span aria-hidden="true" data-testid="thread-dot" style={{ position: "absolute", left: 4, top: 19, width: 8, height: 8, borderRadius: "50%", background: t.brandAccent }} /> : null}
      <span style={{ display: "block", minWidth: 0 }}>
        <span style={{ display: "block", ...words(15, t.text, { fontWeight: 500, overflowWrap: "anywhere" }) }}>{row.title}</span>
        <span style={{ display: "block", ...words(13, t.label) }}>{row.line}</span>
        {row.unseen ? <span data-testid="thread-fresh" style={{ display: "block", ...words(13, t.brandAccent, { fontWeight: 500 }) }}>{`${THREADS_COPY.fresh(row.unseen)} · ${THREADS_COPY.continue}`}</span> : null}
      </span>
    </RowLink>
  );
}

export interface YourThreadsProps {
  threads: readonly ThreadRow[];
  waiting: readonly WaitingRow[];
  /** Where Notifications goes: the Activity page. */
  notificationsTo: string;
}

export function YourThreads({ threads, waiting, notificationsTo }: YourThreadsProps) {
  return (
    <div data-testid="your-threads-column" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <section aria-label={THREADS_COPY.heading} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <SectionHead title={THREADS_COPY.heading} headingLevel={2} />
        {threads.length === 0 ? <p style={{ ...words(13, t.label), padding: "0 16px" }}>{THREADS_COPY.none}</p> : null}
        <div>
          {threads.map((row, at) => (
            <ThreadLine key={row.id} row={row} first={at === 0} />
          ))}
        </div>
        <div style={{ padding: "4px 16px 0" }}>
          <Link to={notificationsTo} style={{ ...words(13, t.text2), textDecoration: "underline", textUnderlineOffset: 3 }}>
            {THREADS_COPY.notifications}
          </Link>
        </div>
      </section>
      {waiting.length > 0 ? (
        <section aria-label={THREADS_COPY.waiting} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <SectionHead title={THREADS_COPY.waiting} headingLevel={2} />
          <p style={{ ...words(13, t.label), padding: "0 16px 4px" }}>{THREADS_COPY.waitingLead}</p>
          <div>
            {waiting.map((row, at) => (
              <RowLink key={row.id} to={row.to} first={at === 0} testId="waiting-post">
                <span style={{ display: "block", ...words(15, t.text, { fontWeight: 500, overflowWrap: "anywhere" }) }}>{row.title}</span>
                <span style={{ display: "block", ...words(13, t.label) }}>{row.line}</span>
              </RowLink>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export default YourThreads;
