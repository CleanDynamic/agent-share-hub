/* CS-10 — /dev/kit/pages/connected?shot=post&view=openbuilds[&as=builder][&answered=1][&refs=1|twin].

   An OpenBuilds post about the bakery build with: an attached step (the composer's tile, its origin line and the piece menu), a
   reply that suggests an edit to it (marked against the step as it was, with Use this for the builder: `as=builder`), a reply that
   attaches a session, and the post marked Answered (`answered=1`). DEV ONLY: reached through ConnectedDemo, nothing is fetched. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useMemo, type ReactNode } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { withLinks } from "@/components/post/postCardModel";
import { seedBakery } from "@/dev/fixtures/connectedRecord";
import { ReplyBox } from "@/pages/site/openbuilds/ReplyBox";
import { PostView } from "@/pages/site/openbuilds/PostView";
import { PieceStateProvider } from "@/components/post/pieceStateContext";
import type { CardAttachment, PostCardData } from "@/components/post/postCardModel";
import type { ReplyItem } from "@/pages/site/openbuilds/postModel";
import type { PieceState } from "@/lib/openbuilds/pieceState";

const none = () => undefined;
const ANA = { id: "ana", name: "Ana Reyes", handle: "ana", avatarUrl: null };
const KOFI = { id: "kofi", name: "Kofi Mensah", handle: "kofi", avatarUrl: null };

const piece = (over: { postId: string; position?: number; suggestion?: boolean; text: string; was?: string }): Extract<CardAttachment, { kind: "step" }> => ({
  kind: "step",
  key: `${over.postId}:${over.position ?? 0}`,
  head: "Step 4 · Prompt",
  text: over.text,
  piece: {
    postId: over.postId,
    position: over.position ?? 0,
    buildId: "bakery",
    nodeId: "b4",
    slug: "bakery-homepage",
    builderId: "ana",
    badge: "4",
    place: "Step 4 · Prompt",
    snapshot: { type: "prompt", title: "Build the homepage", payload: { text: over.text, model: "claude-opus-4" }, ...(over.was ? { was: { title: "Build the homepage", payload: { text: over.was } } } : null) },
    origin: "from Bakery homepage by @ana",
    suggestion: over.suggestion ?? false,
  },
});

const WAS = "Stack: Next.js with the App Router and Tailwind.";

const card: PostCardData = {
  id: "post-1",
  to: "/openbuilds/topics/post-1",
  author: ANA,
  age: "2d",
  spaces: [{ slug: "claude-code", name: "Claude Code" }],
  heading: "Can this prompt keep the theme in one file?",
  text: "Step 4 builds the page but scatters the colours. Is there a better way to say it?",
  attachments: [piece({ postId: "post-1", text: WAS })],
  stillOpen: false,
  tags: [],
  replies: null,
  pinned: false,
  hidden: null,
  engagementBuild: null,
};

const reply = (id: string, author: typeof ANA, body: string, attachments: CardAttachment[]): ReplyItem => ({ id, depth: 0, author, age: "1d", body, about: "Step 4 · Prompt", attachments, likes: 0, liked: false, pinnedBy: null, build: null, step: null, children: [], more: 0, canPin: false, canHide: false, canReport: true });

const replies: ReplyItem[] = [
  reply("r1", KOFI, "Tailwind 4 has no config file, so the theme can live in the stylesheet.", [piece({ postId: "r1", suggestion: true, text: `${WAS.replace("Tailwind.", "Tailwind 4.")} Put the theme in app/globals.css with @theme.`, was: WAS })]),
  reply("r2", KOFI, "Here is the session that worked for me.", [{ kind: "line", key: "r2:0", text: "Session 2 · Claude Code · 3 prompts" }]),
];

/* CN-04, `&refs=1`: the post's text names Step 4, the first reply pastes a link to the step the post attaches (so its card stands under
   the attached one, to compare), and the real reply box is at the foot, its list opened by typing "Step 4". */
const LINKED_REPLY = "Same fix here, with the theme in one file. https://openbuilds.ai/b2/bakery-homepage#node-b4";
const linkedCard: PostCardData = { ...card, text: "[Step 4 · Build the homepage](/b2/bakery-homepage#node-b4) scatters the colours. Is there a better way to say it?" };

function ReferenceShot({ children }: { children: ReactNode }) {
  const client = useMemo(() => {
    const made = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnMount: false, staleTime: Infinity } } });
    seedBakery(made);
    return made;
  }, []);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

export function ConnectedPostShot({ builder, answered, refs = null, bare = false, changed = false }: { /** CN-09 H23: the attached step was edited after the post. */ changed?: boolean; builder: boolean; answered: boolean; refs?: string | null; /** CN-06: the post attaches nothing. */ bare?: boolean }) {
  const phone = useIsPhone();
  // `refs=twin` attaches the same step to that reply as well, to measure one card against the other.
  const attached = piece({ postId: "r3", text: WAS });
  const twin: CardAttachment[] = refs === "twin" ? [{ ...attached, piece: { ...attached.piece, buildTitle: "Bakery homepage", builder: "maya" } }] : [];
  const linked = withLinks("r3", LINKED_REPLY, twin);
  const items = refs ? [reply("r3", KOFI, linked.text, linked.attachments), replies[1]] : replies;
  const box = <ReplyBox pageId="post-1" rootId="post-1" parentId="post-1" about={null} onRemoveAbout={none} signInTo="/login" draftTitle="Reply" buildSlug="bakery-homepage" bar={phone} />;
  const state: PieceState = { ready: true, answered: new Set(answered ? ["post-1"] : []), used: new Map() };
  const view = (
    <PieceStateProvider value={state}>
        <PostView
          crumbs={[{ label: "OpenBuilds", to: "/openbuilds" }]}
          card={changed ? { ...card, attachments: card.attachments.map((entry) => (entry.kind === "step" ? { ...entry, piece: { ...entry.piece, changed: true } } : entry)) } : refs ? linkedCard : bare ? { ...card, attachments: [] } : card}
          answerTo="/compose/new?reply=post-1"
          replyBox={refs ? { at: "foot", node: box } : undefined}
          answered={builder ? { on: answered, onToggle: none } : undefined}
          tab="thread"
          onTab={none}
          replies={items.length}
          shared={0}
          thread={{ items, filter: null }}
          actions={{ onReply: none, onLike: none, onPin: none, onUnpin: none, onHide: none, branchHref: () => "#" }}
          side={{ space: null, shared: [] }}
        />
    </PieceStateProvider>
  );
  return refs ? <ReferenceShot>{view}</ReferenceShot> : view;
}
