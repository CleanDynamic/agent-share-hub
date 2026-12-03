/* CS-10 — /dev/kit/pages/connected?shot=post&view=openbuilds[&as=builder][&answered=1].

   An OpenBuilds post about the bakery build with: an attached step (the composer's tile, its origin line and the piece menu), a
   reply that suggests an edit to it (marked against the step as it was, with Use this for the builder: `as=builder`), a reply that
   attaches a session, and the post marked Answered (`answered=1`). DEV ONLY: reached through ConnectedDemo, nothing is fetched. */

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

export function ConnectedPostShot({ builder, answered }: { builder: boolean; answered: boolean }) {
  const state: PieceState = { ready: true, answered: new Set(answered ? ["post-1"] : []), used: new Map() };
  return (
    <PieceStateProvider value={state}>
        <PostView
          crumbs={[{ label: "OpenBuilds", to: "/openbuilds" }]}
          card={card}
          answered={builder ? { on: answered, onToggle: none } : undefined}
          tab="thread"
          onTab={none}
          replies={replies.length}
          builds={0}
          thread={{ items: replies, filter: null }}
          actions={{ onReply: none, onLike: none, onPin: none, onUnpin: none, onHide: none, branchHref: () => "#" }}
          side={{ space: null, builds: [] }}
        />
    </PieceStateProvider>
  );
}
