/* CS-06: a link named a piece that is no longer in the build. One line at the top of the page, and the page is where it always is.
   CN-12: under it, when there is anything to say, the step as a posted build still has it, the step nearest to where it was, and the
   builds that still have it. */

import { useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";

import { PieceView } from "@/components/build/PieceView";
import { pieceAddress, type AddressKind } from "@/lib/build/addresses";
import type { StepCopy } from "@/lib/build/goneStep";
import { buttonStyle } from "@/lib/theme/controls";
import { SPACE_COMPACT as SPACE } from "@/lib/theme/space";
import { FIGTREE, textStep } from "@/lib/theme/type";
import { t } from "@/lib/theme/tokens";

export const ADDRESS_COPY = {
  gone: (kind: AddressKind) => `That ${kind === "node" ? "step" : kind} is no longer in this build`,
  nearest: (place: string) => `Go to ${place}, the nearest now`,
  still: "Still in",
  show: "Show the step",
  hide: "Hide the step",
} as const;

export interface GoneStepView {
  /** The nearest step now, by its place in this build. */
  nearest: { place: string; to: string } | null;
  copies: readonly StepCopy[];
}

const line: CSSProperties = { margin: 0, fontFamily: FIGTREE, fontSize: textStep.body, fontWeight: 400, lineHeight: "20px", color: t.text2, overflowWrap: "anywhere" };
const link: CSSProperties = { color: t.text, textDecoration: "underline", textUnderlineOffset: 3 };

export function AddressGone({ kind, step, phone = false }: { kind: AddressKind; step?: GoneStepView | null; phone?: boolean }) {
  const [shown, setShown] = useState(false);
  const copy = step?.copies[0];
  const more = kind === "node" && step && (step.nearest || copy);
  return (
    <div style={{ margin: "0 0 9px", display: "flex", flexDirection: "column", gap: SPACE.xs }}>
      <p role="status" data-testid="address-gone" style={{ margin: 0, fontFamily: FIGTREE, fontSize: 15, fontWeight: 500, lineHeight: 1.4, color: t.text }}>
        {ADDRESS_COPY.gone(kind)}
      </p>
      {more ? (
        <p data-testid="address-gone-ways" style={line}>
          {step.nearest ? <Link to={step.nearest.to} style={link}>{ADDRESS_COPY.nearest(step.nearest.place)}</Link> : null}
          {step.nearest && copy ? " · " : null}
          {copy ? (
            <>
              {`${ADDRESS_COPY.still} `}
              {step.copies.map((one, at) => (
                <span key={one.slug}>
                  {at > 0 ? ", " : null}
                  <Link to={pieceAddress(one.slug, { kind: "node", id: one.nodeId }) ?? `/b2/${one.slug}`} style={link}>{one.title}</Link>
                </span>
              ))}
              {" · "}
              <button type="button" aria-expanded={shown} onClick={() => setShown((was) => !was)} style={{ ...buttonStyle("link"), ...line, ...link, display: "inline", padding: 0, minHeight: 0 }}>
                {shown ? ADDRESS_COPY.hide : ADDRESS_COPY.show}
              </button>
            </>
          ) : null}
        </p>
      ) : null}
      {more && copy && shown ? (
        <PieceView testId="address-gone-step" piece={{ kind: "step", id: copy.nodeId }} build={{ slug: copy.slug, title: copy.title }} saved={copy.snapshot} prefer="saved" phone={phone} />
      ) : null}
    </div>
  );
}
