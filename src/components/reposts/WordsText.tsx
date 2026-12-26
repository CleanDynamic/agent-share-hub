/* RP-04: someone's words, where pressing them opens their post. Every plain part is a link to it, one of them in the tab order; a reference
   in them still opens what it names. Where nothing can be pressed they are words. */

import type { CSSProperties } from "react";

import { ReferenceLink } from "@/components/references/ReferenceText";
import { segmentsOf } from "@/lib/references/references";
import { PageLink } from "@/lib/routing/PageLink";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { FIGTREE } from "@/lib/theme/type";

/** Cut after this many lines. */
export const cutAt = (lines: number): CSSProperties => ({ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines, overflow: "hidden" });

function Part({ to, first, children }: { to: string; first: boolean; children: string }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  return (
    <PageLink to={to} tabIndex={first ? undefined : -1} {...handlers} style={{ color: "inherit", textDecoration: "none", borderRadius: 4, ...ring(state.focusVisible) }}>
      {children}
    </PageLink>
  );
}

export function WordsText({ text, to, style, testId }: { text: string; /** Null: the words can't be pressed. */ to: string | null; style?: CSSProperties; testId?: string }) {
  const parts = segmentsOf(text);
  const first = parts.findIndex((one) => one.kind === "text" && one.text.trim() !== "");
  return (
    <p data-testid={testId} style={{ margin: 0, fontFamily: FIGTREE, whiteSpace: "pre-wrap", overflowWrap: "anywhere", ...style }}>
      {parts.map((one, index) => {
        if (one.kind === "text") return to ? <Part key={index} to={to} first={index === first}>{one.text}</Part> : one.text;
        const words = one.kind === "reference" ? one.words : one.text;
        return to === null ? words : <ReferenceLink key={index} to={one.to}>{words}</ReferenceLink>;
      })}
    </p>
  );
}
