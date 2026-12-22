/* CN-04 (H21): `/embed/b2/<slug>#node-<id>`, a small card another site can put in a frame: the piece as the build page draws it, and one
   line saying where it is from. A session's and a part's address work too; an address with no piece shows the first step.

   READ ONLY, because any site can frame it (netlify.toml gives `/embed/*` its own `frame-ancestors`). Its menu copies the words and the
   link and does nothing else, every link opens a new tab, and App.tsx draws no sign-in or terms dialog over it. */

import { useMemo, type MouseEvent } from "react";
import { useLocation, useParams } from "react-router-dom";

import { PieceActionsProvider, type PieceActions } from "@/components/build/pieceActions";
import { PieceView } from "@/components/build/PieceView";
import { useBuildReader } from "@/components/build/useBuildReader";
import { PageEmpty } from "@/components/pagestate/PageState";
import { SeoHead } from "@/components/SeoHead";
import { parseAddress, pieceAddress } from "@/lib/build/addresses";
import { copyText } from "@/lib/connect/copyText";
import type { PieceKey } from "@/lib/social";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, textStep } from "@/lib/theme/type";
import { useIsPhone } from "@/components/shell/useMinWidth";

import { buildPieceDirectory } from "../build/commentPieces";

export const EMBED_COPY = {
  gone: "This piece is no longer available.",
  site: "OpenBuilds",
} as const;

/** Every link in the frame opens a new tab: the site's other pages refuse to be framed. */
function openOutside(event: MouseEvent<HTMLElement>) {
  const link = (event.target as HTMLElement).closest?.("a[href]");
  if (!(link instanceof HTMLAnchorElement)) return;
  event.preventDefault();
  event.stopPropagation();
  window.open(link.href, "_blank", "noopener");
}

export default function EmbedPiece() {
  const { slug = "" } = useParams();
  const { hash } = useLocation();
  return <EmbedCard slug={slug} hash={hash} />;
}

export function EmbedCard({ slug, hash }: { slug: string; hash: string }) {
  const phone = useIsPhone();
  const reading = useBuildReader(slug);
  const { view, build } = reading;

  const piece = useMemo(() => {
    if (!view || !build || !reading.published) return null;
    const directory = buildPieceDirectory({ steps: view.steps, groups: view.map.groups ?? [], making: view.making, build, files: view.map.files, built: view.built, setup: view.setup });
    const address = parseAddress(hash);
    const key: PieceKey = !address || address.kind === "comments" || address.kind === "comment" ? { kind: "step", id: view.steps[0].step.id } : address.kind === "node" ? { kind: "step", id: address.id } : { kind: address.kind, key: address.id };
    return directory.get(key);
  }, [view, build, reading.published, hash]);

  const actions = useMemo<PieceActions>(
    () => ({
      build: { id: build?.id ?? "", slug, title: build?.title ?? null },
      copy: () => void copyText(piece?.snapshot.payload.text ?? ""),
    }),
    [build, slug, piece],
  );

  const title = build?.title?.trim() || "Untitled build";
  const to = piece ? pieceAddress(slug, piece.key.kind === "step" ? { kind: "node", id: piece.key.id } : { kind: piece.key.kind, id: piece.key.key }) : `/b2/${slug}`;
  const line = { fontFamily: FIGTREE, fontSize: textStep.meta, lineHeight: "20px", color: t.label } as const;
  return (
    <main data-testid="embed" onClickCapture={openOutside} style={{ boxSizing: "border-box", minHeight: "100vh", padding: space[3], background: t.surface }}>
      <SeoHead title={piece ? `${piece.name} · ${title}` : title} description={title} path={`/b2/${slug}`} noIndex />
      {piece && build ? (
        <div style={{ display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 }}>
          <PieceActionsProvider value={actions}>
            <PieceView testId="embed-piece" piece={piece.key} build={{ id: build.id, slug, title }} badge={piece.badge} name={piece.name} phone={phone} noLink />
          </PieceActionsProvider>
          <a data-testid="embed-source" href={to ?? undefined} style={{ ...line, textDecoration: "none", overflowWrap: "anywhere" }}>
            {[title, build.builder ? `@${build.builder}` : null, EMBED_COPY.site].filter(Boolean).join(" · ")}
          </a>
        </div>
      ) : reading.state === "loading" ? null : (
        <PageEmpty line={EMBED_COPY.gone} />
      )}
    </main>
  );
}
