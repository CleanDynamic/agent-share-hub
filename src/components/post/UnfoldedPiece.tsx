/* CN-04 (H20): a pasted address, drawn as the piece it names. A step, a session or a part is `AttachedStep`, the card an attachment is
   drawn with, read live; a build is `BuildAttachment`. Until the piece is read, and when it cannot be (a draft, a step since taken
   out, a build that is gone), the address stays a link, so nothing a person pasted is lost. */

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";

import { PieceActionsProvider, type PieceActions } from "@/components/build/pieceActions";
import { PieceMenu } from "@/components/build/PieceMenu";
import { useBuildReader, type BuildReading } from "@/components/build/useBuildReader";
import { ReferenceLink } from "@/components/references/ReferenceText";
import { useAuth } from "@/contexts/AuthContext";
import { parseAddress } from "@/lib/build/addresses";
import type { Post } from "@/lib/openbuilds";
import { readCardWork, type CardWork } from "@/lib/openbuilds/cardWork";
import { NO_PIECE_STATE } from "@/lib/openbuilds/pieceState";
import { siteUrl } from "@/lib/site";
import type { PieceKey } from "@/lib/social";
import { textStep } from "@/lib/theme/type";
import { t } from "@/lib/theme/tokens";
import { buildPieceDirectory } from "@/pages/site/build/commentPieces";

import { AttachedStep } from "./AttachedStep";
import { BuildAttachment } from "./BuildAttachment";
import { PieceStateProvider } from "./pieceStateContext";
import { cardAttachment, type AttachedPiece } from "./postCardModel";

/** A pasted address as an attached piece, from the build as read; null when the build no longer has it. */
export function pieceAt(to: string, reading: BuildReading): AttachedPiece | null {
  const address = parseAddress(to.slice(to.indexOf("#")));
  const { view, build } = reading;
  if (!view || !build || !address || address.kind === "comments" || address.kind === "comment") return null;
  const key: PieceKey = address.kind === "node" ? { kind: "step", id: address.id } : { kind: address.kind, key: address.id };
  const piece = buildPieceDirectory({ steps: view.steps, groups: view.map.groups ?? [], making: view.making, build, files: view.map.files, outputs: view.map.outputs, made: view.made, built: view.built, setup: view.setup }).get(key);
  if (!piece || piece.size === "build") return null;
  return {
    postId: `link:${to}`,
    position: 0,
    buildId: build.id,
    nodeId: address.kind === "node" ? address.id : null,
    slug: build.slug,
    builderId: build.builderId,
    badge: piece.badge,
    place: piece.name,
    snapshot: piece.snapshot,
    origin: null,
    suggestion: false,
    size: piece.size,
    pieceKey: address.kind === "node" ? null : address.id,
    raw: piece.snapshot,
    buildTitle: build.title,
    builder: build.builder ?? null,
  };
}

/** What a post that attached the build would read. */
const namedBy = (buildId: string) => [{ aboutBuildId: null, aboutNodeId: null, attachments: [{ position: 0, kind: "build", buildId, nodeId: null, partKey: null, sessionKey: null, mediaPath: null, mediaKind: null, snapshot: null }] }] as unknown as Post[];

export function UnfoldedPiece({ to }: { to: string }) {
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();
  const slug = /^\/b2\/([^#]+)/.exec(to)?.[1] ?? null;
  const whole = !to.includes("#");
  const reading = useBuildReader(slug);
  const buildId = reading.published ? (reading.build?.id ?? null) : null;
  const read = useQuery({ queryKey: ["posts", "unfoldedBuild", buildId], queryFn: () => readCardWork(namedBy(buildId as string)), enabled: whole && buildId !== null, staleTime: 60_000, refetchOnWindowFocus: false, retry: false });
  const work: CardWork | null = read.data ?? null;

  const piece = useMemo(() => (buildId && !whole ? pieceAt(to, reading) : null), [buildId, whole, to, reading]);
  const actions = useMemo<PieceActions>(
    () => ({ build: { id: buildId ?? "", slug, title: reading.build?.title ?? null }, watch: true, rebuild: () => navigate(isLoggedIn ? `/rebuild/${slug}` : `/login?redirect=${encodeURIComponent(`/rebuild/${slug}`)}`) }),
    [buildId, slug, reading.build?.title, navigate, isLoggedIn],
  );

  if (piece) {
    return (
      <PieceStateProvider value={NO_PIECE_STATE}>
        <AttachedStep attachment={{ kind: "piece", key: piece.postId, piece }} />
      </PieceStateProvider>
    );
  }
  const build = whole && buildId && work ? cardAttachment({ id: "link", stillOpen: false, aboutNodeId: null }, namedBy(buildId)[0].attachments[0], work, new Map()) : null;
  if (build?.kind === "build") {
    return (
      <PieceActionsProvider value={actions}>
        <BuildAttachment attachment={build} titleTo={to} menu={<PieceMenu size="build" piece={{ id: buildId ?? undefined, name: build.title }} />} />
      </PieceActionsProvider>
    );
  }
  return (
    <p data-testid="unfolded-link" style={{ margin: 0, fontSize: textStep.body, lineHeight: "20px", color: t.text2, overflowWrap: "anywhere" }}>
      <ReferenceLink to={to}>{siteUrl(to)}</ReferenceLink>
    </p>
  );
}
