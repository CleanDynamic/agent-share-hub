/* RP-01: the action rows and the two icons, on the reposts sample (`/dev/kit/pages/reposts?shot=rows` and `?shot=icons`). DEV ONLY. */
import { useLayoutEffect, useState, type ReactNode } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { MobileIcon } from "@/components/brand/MobileIcon";
import { FeedPost } from "@/components/gallery/FeedPost";
import { X_FEED, type XSize } from "@/components/gallery/xFeed";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { TopicEngagementRow } from "@/components/social/EngagementRow";
import { IHT_PICTURES } from "@/dev/fixtures/iht";
import { AMARA, NOW, PRIYA, calculator, calculatorMedia, scottish } from "@/dev/fixtures/reposts";
import type { GalleryBuild } from "@/lib/build/gallery";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { learnReposts, type RepostAction } from "@/lib/reposts/live";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { RebuildPost } from "@/pages/site/home/RebuildPost";

const none = () => undefined;
const page = { minHeight: "100vh", background: t.bg, color: t.text, fontFamily: FIGTREE, fontSize: 15, lineHeight: "20px" } as const;
const label = { margin: 0, padding: "24px 16px 4px", fontSize: 13, lineHeight: "16px", fontWeight: 500, color: t.label } as const;

/** A row's Repost, pressed on and off here and nowhere else. */
function useSampleRepost(count: number, start = false): RepostAction {
  const [on, setOn] = useState(start);
  return { on, count: count + (on && !start ? 1 : !on && start ? -1 : 0), onPress: () => setOn((now) => !now) };
}

function Row({ name, size, children }: { name: string; size: XSize; children: ReactNode }) {
  const m = X_FEED[size];
  return (
    <section aria-label={name}>
      <h2 style={label}>{name}</h2>
      <div style={{ padding: `0 16px 0 ${m.padLeft + m.avatar + m.avatarGap}px` }}>{children}</div>
    </section>
  );
}

function Item({ name, size, children }: { name: string; size: XSize; children: ReactNode }) {
  return (
    <section aria-label={name}>
      <h2 style={label}>{name}</h2>
      <div style={{ padding: X_FEED[size].padding }}>{children}</div>
    </section>
  );
}

export function RowsShot({ live }: { live: boolean }) {
  const size: XSize = useIsPhone() ? "phone" : "desktop";
  useLayoutEffect(() => learnReposts(live), [live]);
  const build = useSampleRepost(7);
  const rebuild = useSampleRepost(1);
  const post = useSampleRepost(3);
  const reposted = useSampleRepost(4, true);
  const step = useSampleRepost(4);
  const session = useSampleRepost(0);
  const calculatorBuild = { ...calculator, media: calculatorMedia, nodes: [] } as unknown as GalleryBuild;
  const scottishBuild = { ...scottish, rebuild_count: 1, media: [], nodes: [] } as unknown as GalleryBuild;
  const engagement = (likes: number, comments: number) => ({ counts: { likes, comments }, liked: false, saved: false });
  const saved = { saved: false, onSave: none };
  return (
    <main data-reposts-shot="rows" data-reposts-live={live ? "true" : "false"} style={page}>
      <div style={{ maxWidth: 600, margin: "0 auto", padding: "0 0 48px" }}>
        <Row name="A post" size={size}><TopicEngagementRow x={size} likes={9} liked={false} onLike={none} replies={5} onReply={none} repost={post} save={saved} /></Row>
        <Row name="A post you reposted, liked and saved" size={size}><TopicEngagementRow x={size} likes={18} liked onLike={none} replies={4} onReply={none} repost={reposted} save={{ saved: true, onSave: none }} /></Row>
        {live ? (
          <>
            <Row name="A step" size={size}><TopicEngagementRow x={size} copy={none} replies={3} onReply={none} repost={step} save={saved} /></Row>
            <Row name="A session" size={size}><TopicEngagementRow x={size} copy={none} replies={0} onReply={none} repost={session} save={saved} /></Row>
          </>
        ) : null}
        <Item name="A rebuild" size={size}>
          <RebuildPost
            size={size}
            now={NOW}
            srcByPath={new Map()}
            item={{ kind: "rebuild", key: "r", at: String(scottish.published_at), maker: { id: PRIYA.id, handle: PRIYA.username, name: PRIYA.display_name }, note: String(scottish.rebuild_note), source: { title: calculator.title, handle: AMARA.username }, build: scottishBuild, plaque: scottishBuild, engagement: engagement(7, 1), repost: rebuild }}
          />
        </Item>
        <Item name="A build" size={size}>
          <FeedPost build={calculatorBuild} srcByPath={IHT_PICTURES as never} makerHandle={AMARA.username} makerName={AMARA.display_name} makerAvatar={null} modelsUsed={[]} engagement={engagement(41, 5)} repost={build} now={NOW} x={size} />
        </Item>
      </div>
    </main>
  );
}

const SIZES = [14, 16, 18, 20, 22] as const;
const cell = { display: "flex", alignItems: "center", gap: 6, padding: "8px 0" } as const;

export function IconsShot() {
  return (
    <main data-reposts-shot="icons" style={{ ...page, padding: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "40px repeat(2, minmax(0, 130px))", columnGap: 12, rowGap: 4 }}>
        {(["The desktop's set", "The phone's set"] as const).map((set, index) => (
          <div key={set} style={{ display: "contents" }}>
            <h2 style={{ ...label, gridColumn: "1 / -1", padding: "16px 0 4px" }}>{set}</h2>
            {SIZES.map((size) => (
              <div key={size} style={{ display: "contents" }}>
                <span style={{ ...cell, color: t.label }}>{size}</span>
                {(["repost", "rebuild"] as const).map((name) => (
                  <span key={name} data-icon={name} data-size={size} style={cell}>
                    {index === 0 ? <Glyph name={name} size={size} /> : <MobileIcon name={name} size={size} />}
                    {name === "repost" ? REPOST_COPY.repost : REPOST_COPY.rebuild}
                  </span>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
    </main>
  );
}
