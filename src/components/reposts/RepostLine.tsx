/* RP-03: the one line over a card someone passed on: "Tom Okafor reposted · 1h". The card under it is what it was. With more than one
   person the line is a button: it opens their names and times in place, and a name goes to a profile. */

import { useId, useState, type CSSProperties } from "react";

import { Avatar } from "@/components/brand/Avatar";
import { MobileIcon } from "@/components/brand/MobileIcon";
import { X_FEED, type XSize } from "@/components/gallery/xFeed";
import { useAuth } from "@/contexts/AuthContext";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { repostLine, withoutMine, type Reposters } from "@/lib/reposts/line";
import type { RepostAction } from "@/lib/reposts/live";
import { shortAge } from "@/lib/social/time";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { QuietLink, oneLine, personName, profileOf, small } from "./repostParts";

export interface RepostLineProps {
  reposted: Reposters | undefined;
  size: XSize;
  now: number;
  /** Whose the card is. */
  builderId?: string | null;
  /** The card's own Repost: taking it back takes the reader's name off the line. */
  repost?: RepostAction;
}

const ROW: CSSProperties = { boxSizing: "border-box", display: "flex", alignItems: "center", width: "100%", padding: 0, border: 0, background: "none", textAlign: "left", fontFamily: FIGTREE };

export function RepostLine({ reposted, size, now, builderId, repost }: RepostLineProps) {
  const { user } = useAuth();
  const me = user?.id ?? null;
  const [open, setOpen] = useState(false);
  const list = useId();
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  /** The arrows were off when this card came, or have been pressed off since. Before they are known, the line is as the feed sent it. */
  const words = reposted ? repostLine(withoutMine(reposted, me, repost ? repost.known === true && !repost.on : false), { me, builderId }) : null;
  if (!words) return null;

  const m = X_FEED[size];
  const phone = size === "phone";
  const inside = (
    <>
      <span aria-hidden="true" style={{ width: m.avatar, flex: "none", display: "flex", justifyContent: "flex-end", color: t.label }}>
        <MobileIcon name="repost" size={16} />
      </span>
      <span style={{ ...small(), fontWeight: 500, ...oneLine }}>{[words.text, words.at ? shortAge(words.at, now) : null].filter(Boolean).join(" · ")}</span>
    </>
  );
  const row: CSSProperties = { ...ROW, gap: m.avatarGap };
  if (words.people.length === 0) {
    return (
      <div data-testid="repost-line" style={{ ...row, marginBottom: 6 }}>
        {inside}
      </div>
    );
  }
  return (
    <div data-testid="repost-line" style={{ marginBottom: 6 }}>
      <button type="button" aria-expanded={open} aria-controls={open ? list : undefined} onClick={() => setOpen(!open)} {...handlers} style={{ ...row, position: "relative", cursor: "pointer", borderRadius: 4, ...ring(state.focusVisible) }}>
        {inside}
        {/* A finger's reach, without moving the card. */}
        <span aria-hidden="true" style={{ position: "absolute", inset: phone ? "-12px 0 -8px" : "-6px 0" }} />
      </button>
      {open ? (
        <ul id={list} data-testid="repost-people" style={{ listStyle: "none", margin: `8px 0 8px ${m.avatar + m.avatarGap}px`, padding: "8px 12px", borderRadius: 12, background: t.module, display: "flex", flexDirection: "column", gap: phone ? 0 : 8 }}>
          {words.people.map((person) => (
            <li key={person.id} style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, minHeight: phone ? 44 : undefined }}>
              <Avatar size={20} userId={person.id} name={personName(person)} src={person.avatarUrl} alt="" style={{ borderRadius: 5 }} />
              <QuietLink to={profileOf(person)} style={{ ...small(t.text), fontWeight: 600, ...oneLine, ...(phone ? { lineHeight: "44px" } : null) }}>
                {me && person.id === me ? REPOST_COPY.you : personName(person)}
              </QuietLink>
              {person.handle ? <span style={{ ...small(), ...oneLine }}>{`@${person.handle}`}</span> : null}
              <span style={{ flex: 1 }} />
              <time dateTime={person.at} style={{ ...small(), flex: "none" }}>
                {shortAge(person.at, now)}
              </time>
            </li>
          ))}
          {words.more > 0 ? <li style={{ ...small(), paddingLeft: 28 }}>{REPOST_COPY.others(words.more)}</li> : null}
        </ul>
      ) : null}
    </div>
  );
}

export default RepostLine;
