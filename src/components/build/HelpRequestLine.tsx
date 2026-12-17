/* CM-04 Part 3: the line under a piece that a request for help attaches.

   "Help requested for this step · 1 post, answered", an 8px dot in the accent first, the state a link to the post. The page that read
   the requests provides them (`HelpRequestsProvider`): the build page, the composer, a post's attached tile. Absent, or no request for
   this piece: nothing is drawn. Several requests: the count, "answered" only when every one is, and the link to the oldest one still
   waiting (or the newest, when all are answered). */

import { createContext, useContext, useMemo, type ReactNode } from "react";

import { topicHref } from "@/components/post/postCardModel";
import { helpKey, type HelpRequests, type HelpSize } from "@/lib/openbuilds/connections";
import { PageLink } from "@/lib/routing/PageLink";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, textStep } from "@/lib/theme/type";

export const HELP_LINE_COPY = {
  requested: (size: HelpSize) => `Help requested for this ${size}`,
  state: (count: number, answered: boolean) => `${count} ${count === 1 ? "post" : "posts"}, ${answered ? "answered" : "not answered"}`,
  share: "Share the updated version",
  shared: "Shared the updated version.",
  shareFailed: "The updated version didn't send. Try again.",
} as const;

/** The line the reply with the updated piece says (the series asks for words with work). */
export const SHARE_UPDATED_BODY = "I've updated this since I asked. Here is the new version.";

/** The composer's "Share the updated version": a reply on the request with the piece as it is now. */
export type ShareUpdated = (size: HelpSize, key: string, postId: string) => void;

const Context = createContext<{ requests: HelpRequests | null; share?: ShareUpdated }>({ requests: null });

export function HelpRequestsProvider({ requests, onShare, children }: { requests: HelpRequests | null | undefined; onShare?: ShareUpdated; children: ReactNode }) {
  const value = useMemo(() => ({ requests: requests ?? null, share: onShare }), [requests, onShare]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** What the line says for a piece, or null. Pure apart from the context. */
export function useHelpRequest(size: HelpSize, key: string | null | undefined): { count: number; answered: boolean; to: string; postId: string } | null {
  const { requests } = useContext(Context);
  if (!requests || !key) return null;
  const list = requests.get(helpKey(size, key)) ?? [];
  if (list.length === 0) return null;
  const answered = list.every((one) => one.answered);
  const target = answered ? list[list.length - 1] : list.find((one) => !one.answered) ?? list[0];
  return { count: list.length, answered, to: topicHref(target.postId), postId: target.postId };
}

export function HelpRequestLine({ size, id, indent = 0 }: { size: HelpSize; id: string | null | undefined; indent?: number }) {
  const found = useHelpRequest(size, id);
  const { share } = useContext(Context);
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  const shareHover = useInteractive<HTMLButtonElement>();
  if (!found || !id) return null;
  return (
    <span data-testid="help-requested" style={{ display: "inline-flex", alignItems: "center", gap: 8, paddingLeft: indent, fontFamily: FIGTREE, fontSize: textStep.meta, lineHeight: "20px", color: t.label, minWidth: 0 }}>
      <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 999, background: t.brandAccent, flexShrink: 0 }} />
      <span>{`${HELP_LINE_COPY.requested(size)} · `}</span>
      <PageLink to={found.to} {...handlers} style={{ color: t.text2, textDecoration: "underline", textUnderlineOffset: 3, borderRadius: r.chip, fontVariantNumeric: "tabular-nums", ...ring(state.focusVisible) }}>
        {HELP_LINE_COPY.state(found.count, found.answered)}
      </PageLink>
      {share ? (
        <button
          type="button"
          data-testid="help-share-updated"
          onClick={() => share(size, id, found.postId)}
          {...shareHover.handlers}
          style={{ marginLeft: 8, padding: 0, border: 0, background: "transparent", cursor: "pointer", fontFamily: FIGTREE, fontSize: textStep.meta, lineHeight: "20px", fontWeight: 500, color: t.text2, textDecoration: shareHover.state.hovered ? "underline" : "none", textUnderlineOffset: 3, borderRadius: r.chip, ...ring(shareHover.state.focusVisible) }}
        >
          {HELP_LINE_COPY.share}
        </button>
      ) : null}
    </span>
  );
}
