/* CN-08 H27: a topic page's Steps and Posts, drawn where the Table is, under the same tabs. Pure. */

import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { PageState } from "@/components/pagestate/PageState";
import type { ReadLike } from "@/components/pagestate/pageStateModel";
import { PhonePills } from "@/components/phone/PhonePills";
import { PhoneRow } from "@/components/phone/PhoneRow";
import { PHONE_ROW_STYLE, usePhoneRowLine } from "@/components/phone/phoneRow";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { TextTabs, type TextTab } from "@/components/vision/TextTabs";
import type { StepHit } from "@/lib/build/stepSearch";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";

import { BuildsControl, TABLE_ROW, TableRowSkeletons, ellipsis, text } from "./BuildsFrame";
import { PhoneShowMore } from "./BuildsPhone";
import { PhoneRowSkeletons } from "./BuildsPhoneSkeletons";

export const TOPIC_COPY = {
  all: "All",
  steps: "Steps",
  posts: "Posts",
  follow: "Follow",
  following: "Following",
  noSteps: "No steps yet.",
  noPosts: "No posts yet.",
} as const;

/** All · Steps n · Posts n. A tab with nothing in it is left out (F5) unless it is the one open; one whose number isn't known says none. */
export function topicTabs(counts: { steps: number | null | undefined; posts: number | undefined }, open: string): TextTab[] {
  const tab = (value: string, label: string, count: number | null | undefined): TextTab[] => (count === 0 && value !== open ? [] : [{ value, label, count: count || undefined }]);
  return [{ value: "all", label: TOPIC_COPY.all }, ...tab("steps", TOPIC_COPY.steps, counts.steps), ...tab("posts", TOPIC_COPY.posts, counts.posts)];
}

/** The tabs as the Table draws them, then the open tab's rows. */
export function TopicPanel({ tabs, tab, onTab, read, empty, line, children, more }: { tabs: readonly TextTab[]; tab: string; onTab: (tab: string) => void; read: ReadLike; empty: boolean; line: string; children: ReactNode; more?: { loading: boolean; onMore: () => void } }) {
  const phone = useIsPhone();
  usePhoneRowLine(phone);
  const name = tab === "steps" ? "steps" : "posts";
  return (
    <div data-testid={`topic-${name}`}>
      {phone ? (
        <div style={PHONE_ROW_STYLE}>
          <PhonePills docked label="Topic" pills={tabs.map((entry) => ({ value: entry.value, label: entry.label, count: entry.count as number | undefined }))} value={tab} onChange={onTab} tabs={{ idOf: (value) => `topic-tab-${value}`, controls: "topic-panel" }} />
        </div>
      ) : (
        <div style={{ padding: 4, margin: -4, overflowX: "auto", scrollbarWidth: "none" }}>
          <TextTabs tabs={tabs.map((entry) => ({ ...entry, id: `topic-tab-${entry.value}`, controls: "topic-panel" }))} value={tab} onChange={onTab} label="Topic" rule={false} />
        </div>
      )}
      <div id="topic-panel" role="tabpanel" aria-labelledby={`topic-tab-${tab}`} style={{ marginTop: phone ? 4 : 20 }}>
        <PageState read={read} thing={name} region={name === "steps" ? TOPIC_COPY.steps : TOPIC_COPY.posts} skeleton={phone ? <PhoneRowSkeletons count={6} /> : <TableRowSkeletons count={6} />} empty={{ when: () => empty, line }} style={{ padding: phone ? "16px" : "16px 0" }}>
          {() => (
            <>
              {children}
              {more && phone ? <PhoneShowMore onMore={more.onMore} loading={more.loading} /> : null}
              {more && !phone ? (
                <div style={{ marginTop: 20, display: "flex", justifyContent: "center" }}>
                  <BuildsControl onClick={more.onMore} disabled={more.loading}>
                    Show more
                  </BuildsControl>
                </div>
              ) : null}
            </>
          )}
        </PageState>
      </div>
    </div>
  );
}

/** A step as the Table draws a build: its title, then where it is, at the row's height. */
function StepLink({ step }: { step: StepHit }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  return (
    <Link to={step.href} {...handlers} style={{ display: "flex", flexDirection: "column", justifyContent: "center", height: TABLE_ROW, padding: "0 12px", borderRadius: r.chip, background: state.hovered ? t.module : "transparent", textDecoration: "none", ...ring(state.focusVisible) }}>
      <span style={{ ...text(15, 600, t.text), ...ellipsis }}>{step.title}</span>
      <span style={{ ...text(13, 400, t.label), ...ellipsis }}>{step.line}</span>
    </Link>
  );
}

export function StepRows({ steps }: { steps: readonly StepHit[] }) {
  const phone = useIsPhone();
  if (phone) return <>{steps.map((step) => <PhoneRow key={step.id} title={step.title} line={step.line} to={step.href} trail={{ kind: "chevron" }} />)}</>;
  return (
    <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 2 }}>
      {steps.map((step) => (
        <li key={step.id}>
          <StepLink step={step} />
        </li>
      ))}
    </ul>
  );
}

/** Follow, in the head's default control. */
export function TopicFollow({ following, onFollow }: { following: boolean; onFollow: () => void }) {
  return (
    <BuildsControl data-testid="topic-follow" aria-pressed={following} selected={following} onClick={onFollow}>
      {following ? TOPIC_COPY.following : TOPIC_COPY.follow}
    </BuildsControl>
  );
}
