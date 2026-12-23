/* CN-12: once a build is posted: that it is, the way to it, and who was told. The composer's own line, in the strip it always had. */

import { Link } from "react-router-dom";

import { t } from "@/lib/theme/tokens";
import { FIGTREE, textStep } from "@/lib/theme/type";

export const POSTED_COPY = { posted: "Posted.", open: "Open the build", told: (handle: string) => `@${handle} was told.` } as const;

const meta = (weight: 400 | 500) => ({ fontFamily: FIGTREE, fontSize: textStep.meta, fontWeight: weight, lineHeight: "20px", color: t.text });

export function PostedLine({ slug, told }: { slug: string; told?: string | null }) {
  return (
    <div
      role="status"
      data-testid="sandbox-published"
      style={{ padding: "8px 12px", borderRadius: 6, background: t.evidenceFill, ...meta(400), display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 4 }}
    >
      <span>{POSTED_COPY.posted}</span>
      <Link to={`/b2/${slug}`} style={{ ...meta(500), textDecoration: "underline", textUnderlineOffset: 3 }}>
        {POSTED_COPY.open}
      </Link>
      {told ? <span>{POSTED_COPY.told(told)}</span> : null}
    </div>
  );
}
