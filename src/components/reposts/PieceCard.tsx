/* RP-03: a step or a session someone passed on without words: a card of its own under its builder's name. The build's title, then the
   step's tile or the session's card. Everything on it acts on the piece in its build. */

import { useMemo, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { Avatar } from "@/components/brand/Avatar";
import { sliceOf } from "@/components/build/pieceSlice";
import { useBuildReader } from "@/components/build/useBuildReader";
import { MoreButton } from "@/components/gallery/MoreButton";
import { X_FEED, X_ROW_GAP, xGrid, xMeta, xName, type XSize } from "@/components/gallery/xFeed";
import { TopicEngagementRow } from "@/components/social/EngagementRow";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreSheet } from "@/components/shell/MoreSheet";
import { useAuth } from "@/contexts/AuthContext";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import { usePartCommentCounts } from "@/hooks/useBuildComments";
import { useSavedPieces } from "@/hooks/useSavedPieces";
import { pieceAddress } from "@/lib/build/addresses";
import { COPY_LINK_FAILED, DONE } from "@/lib/copy/copy";
import { copyToClipboard } from "@/lib/deepLink";
import type { RepostedPiece } from "@/lib/feed/getBuildFeed";
import { REPOST_COPY } from "@/lib/reposts/copy";
import type { RepostAction } from "@/lib/reposts/live";
import { PageLink } from "@/lib/routing/PageLink";
import { siteUrl } from "@/lib/site";
import { shortAge } from "@/lib/social/time";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { copyTextOf } from "@/pages/site/build/BuildSteps";

import { Original, type Work } from "./Original";
import { QuietLink, oneLine, personName, profileOf, small } from "./repostParts";

export interface PieceCardProps {
  item: RepostedPiece;
  size: XSize;
  now: number;
  repost?: RepostAction;
}

const words: CSSProperties = { fontFamily: FIGTREE, minWidth: 0 };

export function PieceCard({ item, size, now, repost }: PieceCardProps) {
  const { target, build, builder } = item;
  const m = X_FEED[size];
  const phone = size === "phone";
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();
  const theme = useResolvedTheme();
  const reading = useBuildReader(build.slug);
  const piece = useMemo(() => (target.kind === "step" ? ({ kind: "step", id: target.nodeId } as const) : ({ kind: "session", key: target.sessionKey } as const)), [target]);
  const slice = useMemo(() => (reading.view ? sliceOf(reading.view, piece, theme) : null), [reading.view, piece, theme]);
  const counts = usePartCommentCounts(build.id, true).data;
  const saves = useSavedPieces(build.id, true);

  const ref = target.kind === "step" ? target.nodeId : target.sessionKey;
  const to = pieceAddress(build.slug, target.kind === "step" ? { kind: "node", id: ref } : { kind: "session", id: ref }) ?? `/b2/${build.slug}`;
  const signIn = () => navigate(`/login?redirect=${encodeURIComponent(to)}`);
  const said = counts?.[target.kind === "step" ? "node" : "session"][ref];
  const saved = saves?.isSaved(target.kind, ref) ?? false;
  const work: Work = { of: target.kind, buildId: build.id, slug: build.slug, title: build.title, postedAt: build.postedAt, nodeId: target.kind === "step" ? ref : null, sessionKey: target.kind === "session" ? ref : null, builder };
  const name = personName(builder);
  const line = [builder.handle ? `@${builder.handle}` : null, build.postedAt ? shortAge(build.postedAt, now) : null].filter(Boolean).join(" · ");
  const copy = () => {
    if (!slice || slice.steps.length === 0) return;
    void copyToClipboard(slice.steps.map(copyTextOf).join("\n\n")).then((ok) => toast(ok ? DONE.copied : REPOST_COPY.copyFailed));
  };

  return (
    <article data-testid="reposted-piece" data-piece={target.kind} aria-label={item.title ?? build.title} style={xGrid(size)}>
      <Avatar size={m.avatar} userId={builder.id} name={name} src={builder.avatarUrl} phone={phone} />
      <div style={{ minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 4, minHeight: m.line, marginBottom: X_ROW_GAP, whiteSpace: "nowrap", minWidth: 0 }}>
          <QuietLink to={profileOf(builder)} style={{ ...words, ...xName(size), color: t.text, flex: "0 1 auto", maxWidth: "70%", ...oneLine }}>
            {name}
          </QuietLink>
          <span style={{ ...words, ...xMeta(size), color: t.label, ...oneLine }}>{line}</span>
          <span style={{ flex: 1 }} />
          <PieceMore to={to} build={build} handle={builder.handle} title={item.title ?? build.title} phone={phone} box={m.moreBox} hit={m.moreHit} step={target.kind === "step"} />
        </div>
        <div style={{ marginBottom: 10, minWidth: 0 }}>
          <QuietLink to={`/b2/${build.slug}`} style={{ ...small(t.text2), overflowWrap: "anywhere" }}>
            {build.title}
          </QuietLink>
        </div>
        <Original work={work} size={size} bare />
        <TopicEngagementRow
          x={size}
          replies={(said?.comments ?? 0) + (said?.suggestions ?? 0)}
          onReply={() => navigate(to)}
          copy={copy}
          repost={repost}
          save={{ saved, onSave: () => (saves ? saves.toggle(target.kind, ref) : isLoggedIn ? undefined : signIn()) }}
        />
      </div>
    </article>
  );
}

/** More on it: the piece in its build, the build, its builder and Copy link, as a build's card has. */
function PieceMore({ to, build, handle, title, phone, box, hit, step }: { to: string; build: RepostedPiece["build"]; handle: string | null; title: string; phone: boolean; box: number; hit: number; step: boolean }) {
  const [open, setOpen] = useState(false);
  const items = [
    { label: step ? REPOST_COPY.openStep : REPOST_COPY.openSession, to },
    { label: REPOST_COPY.openBuild, to: `/b2/${build.slug}` },
    ...(handle ? [{ label: `@${handle}`, to: `/profile/${encodeURIComponent(handle)}` }] : []),
  ];
  const link = siteUrl(to);
  if (phone) {
    return (
      <>
        <MoreButton onPress={() => setOpen(true)} box={box} hit={hit} />
        <MoreSheet open={open} onOpenChange={setOpen} link={link} name={title} items={items} />
      </>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <MoreButton box={box} hit={hit} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items.map((one) => (
          <DropdownMenuItem key={one.label} asChild>
            <PageLink to={one.to}>{one.label}</PageLink>
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem onSelect={() => void copyToClipboard(link).then((ok) => toast(ok ? DONE.linkCopied : COPY_LINK_FAILED))}>{REPOST_COPY.copyLink}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default PieceCard;
