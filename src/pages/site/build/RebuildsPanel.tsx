/* CS-09 P5: the build's rebuilds, under its comments.

   "3 rebuilds", newest first (the order `listRebuilds` gives). Each is a card on `t.module`: its title as the link, "by @builder",
   the builder's note, and the first Δ line (the same `deltaLine` the rebuild's own page shows). Beside the list, Lineage and
   Compare, which stay as they were. Nothing here counts, ranks or sorts by anything but time.

   VW-06: a press on a rebuild's title opens the rebuild viewer; its Open goes to the rebuild's page.

   PURE: the page reads the rebuilds, the handles and the Δ lines and hands them in. */

import { RebuildNote } from "@/components/build/RebuildNote";
import { useOpensRebuild } from "@/components/build/rebuildViewer/useOpensRebuild";
import { PANEL_GUTTER } from "@/components/shell/chromeSize";
import { PageLink as Link } from "@/lib/routing/PageLink";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

export const REBUILDS_COPY = {
  heading: (count: number) => `${count.toLocaleString("en-GB")} ${count === 1 ? "rebuild" : "rebuilds"}`,
  by: (handle: string) => `by @${handle}`,
  lineage: "See the family tree",
  compare: (title: string) => `Compare with ${title}`,
  untitled: "that rebuild",
} as const;

export interface RebuildCardView {
  id: string;
  slug: string;
  title: string;
  /** The builder's handle, without "@", when the profile has one. */
  handle: string | null;
  /** What the builder said they changed and why. */
  note: string | null;
  /** "Δ swapped model: …, and 3 more", once read; null while it is not known. */
  delta: string | null;
}

export interface RebuildsPanelProps {
  rebuilds: readonly RebuildCardView[];
  /** The source's own slug: where Lineage and Compare live. */
  sourceSlug: string;
}

const LINK = { fontFamily: FIGTREE, fontSize: 13, color: t.action, textDecoration: "underline", textUnderlineOffset: 3, borderRadius: r.chip } as const;

function CardLink({ to, children, size = 15, weight = 600, colour = t.text, underline = false, testId, opens }: { to: string; children: string; size?: number; weight?: number; colour?: string; underline?: boolean; testId?: string; /** The rebuild whose viewer it opens. */ opens?: string }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  const { onClick, viewer } = useOpensRebuild(opens, to);
  return (
    <>
      <Link
        to={to}
        onClick={onClick}
        data-testid={testId}
        {...handlers}
        style={{ ...LINK, fontSize: size, fontWeight: weight, lineHeight: "20px", color: colour, textDecoration: underline ? "underline" : "none", overflowWrap: "anywhere", ...ring(state.focusVisible) }}
      >
        {children}
      </Link>
      {viewer}
    </>
  );
}

export function RebuildsPanel({ rebuilds, sourceSlug }: RebuildsPanelProps) {
  if (rebuilds.length === 0) return null;
  return (
    <section data-testid="build-rebuilds-list" aria-labelledby="build-rebuilds-heading" style={{ display: "flex", flexDirection: "column", gap: PANEL_GUTTER, minWidth: 0 }}>
      <h2 id="build-rebuilds-heading" style={{ margin: 0, fontFamily: FIGTREE, fontSize: 20, fontWeight: 600, color: t.text }}>
        {REBUILDS_COPY.heading(rebuilds.length)}
      </h2>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: PANEL_GUTTER }}>
        {rebuilds.map((rebuild) => (
          <li key={rebuild.id} data-testid="build-rebuilds-item" style={{ background: t.module, borderRadius: 12, padding: 16, display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
            <CardLink to={`/b2/${rebuild.slug}`} testId="build-rebuild-title" opens={rebuild.slug}>{rebuild.title.trim() || REBUILDS_COPY.untitled}</CardLink>
            {rebuild.handle ? <span style={{ fontFamily: FIGTREE, fontSize: 13, lineHeight: "20px", color: t.label }}>{REBUILDS_COPY.by(rebuild.handle)}</span> : null}
            <RebuildNote note={rebuild.note} line={rebuild.delta} testId="build-rebuild" />
            <CardLink to={`/b2/${sourceSlug}/compare/${rebuild.slug}`} size={13} weight={400} colour={t.action} underline testId="build-rebuild-compare">
              {REBUILDS_COPY.compare(rebuild.title.trim() || REBUILDS_COPY.untitled)}
            </CardLink>
          </li>
        ))}
      </ul>
      <CardLink to={`/b2/${sourceSlug}/lineage`} size={13} weight={400} colour={t.action} underline testId="build-rebuilds-lineage">
        {REBUILDS_COPY.lineage}
      </CardLink>
    </section>
  );
}
