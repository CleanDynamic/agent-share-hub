/* CN-04 (H19): a comment's, a post's, a reply's or a note's words, with its references and pasted addresses as links in the same type and
   colour as the words around them. Only the addresses `segmentsOf` knows are links; everything else is text, never HTML. */

import { PageLink } from "@/lib/routing/PageLink";
import { segmentsOf } from "@/lib/references/references";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";

export function ReferenceLink({ to, children }: { to: string; children: string }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  return (
    <PageLink to={to} data-testid="reference" {...handlers} style={{ color: "inherit", font: "inherit", textDecoration: "underline", textUnderlineOffset: 3, borderRadius: r.control, ...ring(state.focusVisible) }}>
      {children}
    </PageLink>
  );
}

export function ReferenceText({ text }: { text: string }) {
  return (
    <>
      {segmentsOf(text).map((one, index) =>
        one.kind === "text" ? one.text : (
          <ReferenceLink key={index} to={one.to}>
            {one.kind === "reference" ? one.words : one.text}
          </ReferenceLink>
        ),
      )}
    </>
  );
}
