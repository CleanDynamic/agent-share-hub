// RebuildLink: "Rebuilt from ..." or a rebuild's title, wherever a rebuild is named off its own page (VW-08): a feed card, a profile, a
// post's shared work, a comment. A press opens the rebuild viewer; it is still a link, to where the reader can follow the two builds.

import type { ComponentProps } from "react";

import { PageLink } from "@/lib/routing/PageLink";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";

import { useOpensRebuild, type OpensTarget } from "./useOpensRebuild";

export interface RebuildLinkProps extends Omit<ComponentProps<typeof PageLink>, "onClick" | "to"> {
  /** The rebuild, or the build whose only rebuild it is. Null: a link and no more. */
  opens: OpensTarget | null;
  /** The build whose address the link has. */
  slug: string;
  /** Where the link goes: the build's family, or its page. */
  page?: "lineage" | "build";
  /** Its colour under the pointer. */
  hoverColor?: string;
  /** A line of small words: the target is 44 tall without moving the line (UX-04's rule for a line's links). */
  reach?: boolean;
}

export function RebuildLink({ opens, slug, page = "lineage", hoverColor, reach = false, style, children, ...rest }: RebuildLinkProps) {
  const to = page === "build" ? `/b2/${slug}` : `/b2/${slug}/lineage`;
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  const { onClick, viewer } = useOpensRebuild(opens, to);
  return (
    <>
      <PageLink to={to} {...rest} {...handlers} onClick={onClick} style={{ color: "inherit", textDecoration: "none", borderRadius: 4, ...(reach ? { position: "relative", alignSelf: "flex-start" } : null), ...style, ...(hoverColor && state.hovered ? { color: hoverColor } : null), ...ring(state.focusVisible) }}>
        {children}
        {reach ? <span aria-hidden="true" style={{ position: "absolute", inset: "-14px -6px" }} /> : null}
      </PageLink>
      {viewer}
    </>
  );
}

export default RebuildLink;
