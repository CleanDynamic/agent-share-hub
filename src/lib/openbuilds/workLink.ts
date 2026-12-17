// CM-06 Part 2: Paste a work link. A build, session or step address (CS-06's, `src/lib/build/addresses.ts`) read into what a reply
// attaches. A reply attaches only the replier's own work, as the database says; someone else's link is named, not attached.

import { parseAddress } from "@/lib/build/addresses";

import type { AttachmentInput } from "./attach";
import { db, postLayerError } from "./types";

export type WorkLink = { slug: string; piece: { kind: "build" } | { kind: "session"; key: string } | { kind: "step"; nodeId: string } | { kind: "part"; key: string } };

/** `https://…/b2/<slug>#node-<id>`, `/b2/<slug>#session-<key>`, `/b2/<slug>`: what it names, or null when it is not a work address. */
export function parseWorkLink(text: string): WorkLink | null {
  const raw = text.trim();
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw, "https://openbuilds.invalid");
  } catch {
    return null;
  }
  const match = /^\/b2\/([^/?#]+)\/?$/.exec(url.pathname);
  if (!match) return null;
  let slug: string;
  try {
    slug = decodeURIComponent(match[1]);
  } catch {
    return null;
  }
  const address = parseAddress(url.hash);
  if (!address) return url.hash && url.hash !== "#" ? null : { slug, piece: { kind: "build" } };
  if (address.kind === "node") return { slug, piece: { kind: "step", nodeId: address.id } };
  if (address.kind === "session") return { slug, piece: { kind: "session", key: address.id } };
  if (address.kind === "part") return { slug, piece: { kind: "part", key: address.id } };
  return null;
}

export const WORK_LINK_COPY = {
  notWork: "That isn't a build, session or step address.",
  notFound: "We couldn't find that work.",
  notYours: "A reply can attach only your own work. Name it in your words instead.",
} as const;

export type ResolvedLink = { ok: true; input: AttachmentInput; title: string; draft: boolean } | { ok: false; reason: string };

/** The link as an attachment, when it names the reader's own work. One read: the build by its address. */
export async function resolveWorkLink(text: string, viewerId: string): Promise<ResolvedLink> {
  const link = parseWorkLink(text);
  if (!link) return { ok: false, reason: WORK_LINK_COPY.notWork };
  const response = await db.from("builds").select("id, title, status, creator_id").eq("slug", link.slug).limit(1).maybeSingle();
  if (response.error) throw postLayerError("resolveWorkLink", response);
  const build = response.data as { id: string; title: string | null; status: string; creator_id: string } | null;
  if (!build) return { ok: false, reason: WORK_LINK_COPY.notFound };
  if (build.creator_id !== viewerId) return { ok: false, reason: WORK_LINK_COPY.notYours };
  const title = build.title?.trim() || "Untitled build";
  const draft = build.status === "draft";
  const { piece } = link;
  if (piece.kind === "build") return { ok: true, input: { kind: "build", buildId: build.id }, title, draft };
  if (piece.kind === "step") return { ok: true, input: { kind: "step", buildId: build.id, nodeId: piece.nodeId }, title, draft };
  if (piece.kind === "session") return { ok: true, input: { kind: "session", buildId: build.id, sessionKey: piece.key }, title, draft };
  return { ok: true, input: { kind: "part", buildId: build.id, partKey: piece.key }, title, draft };
}
