/* A build attached to a post, as the card draws it: its title, how much is in it and a strip of its steps. CN-04 took it out of
   `PostCard` so a pasted link to a build draws the same card, with its title as the link and the build's menu in the corner. */

import type { CSSProperties, ReactNode } from "react";

import { ReferenceLink } from "@/components/references/ReferenceText";
import { StepStripTiles } from "@/components/vision/StepStripTiles";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import type { PostCardProps } from "./PostCard";
import { STATE_COPY, sessionsWords, type CardAttachment } from "./postCardModel";

const plain: CSSProperties = { fontFamily: FIGTREE, margin: 0 };

export interface BuildAttachmentProps {
  attachment: Extract<CardAttachment, { kind: "build" }>;
  onPickTile?: (id: string) => void;
  renderTile?: PostCardProps["renderTile"];
  /** The title links here (a pasted link's card). Absent: plain words, as an attached build has. */
  titleTo?: string;
  menu?: ReactNode;
}

export function BuildAttachment({ attachment, onPickTile, renderTile, titleTo, menu }: BuildAttachmentProps) {
  const facts = [attachment.sessions > 0 ? sessionsWords(attachment.sessions) : null, attachment.steps > 0 ? `${attachment.steps} ${attachment.steps === 1 ? "step" : "steps"}` : null].filter(Boolean).join(" · ");
  return (
    <div data-testid="post-card-build" style={{ background: t.module, borderRadius: 12, padding: "12px 14px", ...(menu ? { position: "relative" } : null) }}>
      {menu ? <div style={{ position: "absolute", top: 8, right: 8 }}>{menu}</div> : null}
      <div style={{ ...plain, fontSize: 13, lineHeight: "16px", color: t.label }}>Build</div>
      <div style={{ ...plain, marginTop: 2, fontSize: 15, fontWeight: 600, lineHeight: "20px", overflowWrap: "anywhere" }}>{titleTo ? <ReferenceLink to={titleTo}>{attachment.title}</ReferenceLink> : attachment.title}</div>
      {facts ? <div style={{ ...plain, fontSize: 13, lineHeight: "16px", color: t.label }}>{facts}</div> : null}
      <StepStripTiles tiles={attachment.tiles} openLabel={STATE_COPY.requested} margin="8px 0 0" onPick={onPickTile} renderTile={renderTile} />
    </div>
  );
}
