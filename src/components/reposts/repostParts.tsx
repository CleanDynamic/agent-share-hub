/* RP-03: the small parts every repost is made of: whose it is, a link that reads as words, one line. Apart from the tiles they stand on, so
   the feed's own line doesn't bring a build's tiles with it. */

import type { CSSProperties, ReactNode } from "react";

import { Avatar } from "@/components/brand/Avatar";
import { REPOST_COPY } from "@/lib/reposts/copy";
import type { RepostPerson } from "@/lib/reposts/types";
import { PageLink } from "@/lib/routing/PageLink";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

export const oneLine: CSSProperties = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 };
export const small = (color: string = t.label): CSSProperties => ({ margin: 0, fontFamily: FIGTREE, fontSize: 13, lineHeight: "18px", color });

/** A link that reads as the words it holds: the place says it opens. Plain words where nothing can be pressed. */
export function QuietLink({ to, live = true, style, children, label, again = false }: { to: string | null; live?: boolean; style?: CSSProperties; children: ReactNode; label?: string; /** RP-04: a second way to where the link before it goes: pressed, and passed over by Tab. */ again?: boolean }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  if (!live || !to) return <span style={style}>{children}</span>;
  return (
    <PageLink to={to} aria-label={label} tabIndex={again ? -1 : undefined} {...handlers} style={{ color: "inherit", textDecoration: state.hovered ? "underline" : "none", textUnderlineOffset: 3, borderRadius: 4, ...style, ...ring(state.focusVisible) }}>
      {children}
    </PageLink>
  );
}

export const profileOf = (person: RepostPerson): string | null => (person.handle ? `/profile/${encodeURIComponent(person.handle)}` : null);
export const personName = (person: RepostPerson): string => person.name?.trim() || (person.handle ? `@${person.handle}` : REPOST_COPY.someone);

/** Whose it is, over the thing: a small avatar, the name and the handle. */
export function By({ person, live = true }: { person: RepostPerson; live?: boolean }) {
  return (
    <span data-testid="repost-by" style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
      <Avatar size={20} userId={person.id} name={personName(person)} src={person.avatarUrl} alt="" style={{ borderRadius: 5 }} />
      <QuietLink to={profileOf(person)} live={live} style={{ ...small(t.text), fontWeight: 700, ...oneLine }}>
        {personName(person)}
      </QuietLink>
      {person.handle ? <span style={{ ...small(), ...oneLine }}>{`@${person.handle}`}</span> : null}
    </span>
  );
}
