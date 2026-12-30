/* CN-02 H2, H22: the byline's links, drawn in the byline's own type and colour.

   Desktop: a run after `@builder · posted <date>` in `BuildByline`'s row, the same 15/400 `--label`, " · " between, each link
   underlined. Only the source's title gives way (an ellipsis, said in full in the hover title), so the row stays one line.
   Phone: the byline's author row is one line with Follow in it, so the links are its second line, in the same type, each a 44 high
   target as the name is. Nothing at all with no links (F5).

   VW-08: "Rebuilt from" and a count of one rebuild open the rebuild viewer. */

import type { CSSProperties } from "react";
import { Link } from "react-router-dom";

import { useOpensRebuild } from "@/components/build/rebuildViewer/useOpensRebuild";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";

import { BYLINE_LINKS_COPY, type BylineLink } from "./bylineLinks";

const ellipsis: CSSProperties = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

function OneLink({ link, phone }: { link: BylineLink; phone: boolean }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  const { onClick, viewer } = useOpensRebuild(link.opens, link.to);
  /* The source's title is the one that can run long: it gives way first. */
  const gives = link.key === "rebuilt-from";
  return (
    <>
      <Link
        to={link.to}
        onClick={onClick}
        title={link.title}
        aria-label={link.title === link.label ? undefined : `${link.label}. ${link.title}`}
        data-testid={`byline-${link.key}`}
        {...handlers}
        style={{
          color: "inherit",
          textDecoration: "underline",
          textUnderlineOffset: 3,
          borderRadius: 4,
          flex: gives ? "0 1 auto" : "none",
          minWidth: gives ? 0 : undefined,
          ...ellipsis,
          ...(phone ? { display: "inline-flex", alignItems: "center", minHeight: 44 } : { display: "inline-block" }),
          ...ring(state.focusVisible),
        }}
      >
        {phone && gives ? <span style={{ minWidth: 0, ...ellipsis }}>{link.label}</span> : link.label}
      </Link>
      {viewer}
    </>
  );
}

/** The links, " · " between, in the host's type (`style`). `lead` puts a " · " first, for the desktop run that follows the date. */
export function BylineLinks({ links, phone, lead = false, style }: { links: readonly BylineLink[] | undefined; phone: boolean; lead?: boolean; style?: CSSProperties }) {
  if (!links || links.length === 0) return null;
  return (
    <span data-testid="byline-links" role="group" aria-label={BYLINE_LINKS_COPY.group} style={{ display: "flex", alignItems: "center", minWidth: 0, whiteSpace: "pre", ...style }}>
      {links.map((link, index) => (
        <span key={link.key} style={{ display: "contents" }}>
          {lead || index > 0 ? <span aria-hidden="true" style={{ flex: "none" }}>{" · "}</span> : null}
          <OneLink link={link} phone={phone} />
        </span>
      ))}
    </span>
  );
}
