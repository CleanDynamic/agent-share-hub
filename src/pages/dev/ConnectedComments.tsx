/* CS-07 — /dev/kit/pages/connected?shot=comments[&box=quote|suggest|output|text|offer][&as=builder].

   Comments that carry work, as the real components draw them: one comment of each kind (words, a quote, a quote the piece has changed
   since, a suggestion, a used suggestion, an image output and a file output from a step, a comment about a session and one about a part,
   a deleted comment whose replies stay), the comment box open in each mode, and the build's List with each piece's conversation count in
   its tile foot and its session and part heads.

   The section reads a cache seeded here, so nothing is asked of the server; the dev page is signed out, so the box is drawn on its own
   (`WorkBox`) beside it. DEV ONLY: reached through ConnectedDemo. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { PieceActionsProvider, type PieceActions } from "@/components/build/pieceActions";
import { seedBakery } from "@/dev/fixtures/connectedRecord";
import { Comments } from "@/components/social/Comments";
import { WorkBox, emptyOutput, type WorkDraft } from "@/components/social/CommentWork";
import { PieceCountsProvider } from "@/components/social/pieceCounts";
import type { PieceView } from "@/components/social/pieces";
import { COMMENTS_KEY, PART_COUNTS_KEY, appendComment } from "@/hooks/useBuildComments";
import { countsOf, nestComments, type BuildComment, type PieceCounts, type PieceSnapshot } from "@/lib/social";
import { t } from "@/lib/theme/tokens";
import { buildPieceDirectory } from "@/pages/site/build/commentPieces";
import { StepsList } from "@/pages/site/build/BuildSteps";
import type { BuildStepsView } from "@/pages/site/build/buildModel";

const BUILD = "connected-bakery";
const SLUG = "bakery-homepage";
const none = () => undefined;

/** The theme's colour for a token, read where the page is drawn: an image cannot carry `var()`, so its fills are resolved here, not written as hex. */
const resolved = (token: string): string => {
  const name = token.replace(/^var\(/, "").replace(/\).*$/, "");
  return (typeof document !== "undefined" && getComputedStyle(document.documentElement).getPropertyValue(name).trim()) || "currentColor";
};

/** A small picture to stand in for an uploaded image: the dev page asks for no signed address. */
const picture = (): string => {
  const [ground, band, ink] = [resolved(t.module), resolved(t.line), resolved(t.text2)];
  return `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="${ground}"/><rect x="40" y="40" width="560" height="60" fill="${band}"/><rect x="40" y="130" width="360" height="24" fill="${ink}"/><rect x="40" y="170" width="440" height="24" fill="${ink}"/></svg>`)}`;
};

export function row(id: string, over: Partial<BuildComment>): BuildComment {
  return {
    id,
    buildId: BUILD,
    nodeId: null,
    parentId: null,
    authorId: "sam",
    author: { id: "sam", username: "sam", displayName: "Sam", avatarUrl: null },
    body: "",
    isHidden: false,
    createdAt: "2026-12-01T09:00:00Z",
    editedAt: null,
    workKind: null,
    sessionKey: null,
    partKey: null,
    snapshot: null,
    mediaPath: null,
    mediaKind: null,
    usedAt: null,
    usedBy: null,
    deletedAt: null,
    ...over,
  };
}

export const person = (handle: string, name: string): Pick<BuildComment, "authorId" | "author"> => ({ authorId: handle, author: { id: handle, username: handle, displayName: name, avatarUrl: null } });

export function CommentsShot({ view, phone, box, builder, refs = false, arrive = false }: { view: BuildStepsView; phone: boolean; box: string | null; builder: boolean; refs?: boolean; /** CN-09 H30: one more comment arrives as the page is open. */ arrive?: boolean }) {
  const directory = useMemo(() => buildPieceDirectory({ steps: view.steps, groups: view.groups ?? view.map.groups ?? [], making: view.making, build: { id: BUILD, title: "Bakery homepage", slug: SLUG } }), [view]);
  const step = (id: string): PieceView => directory.get({ kind: "step", id }) as PieceView;
  const homepage = step("b4");
  const deploy = step("b6");
  const session = directory.get({ kind: "session", key: (view.groups ?? view.map.groups ?? []).map((group) => group.key).find((key): key is string => Boolean(key)) ?? "" });
  const part = [...(function* () { for (const entry of ["a", "b", "c"]) { const found = directory.get({ kind: "part", key: entry }); if (found) yield found; } })()][0] ?? null;

  const rows = useMemo<BuildComment[]>(() => {
    const live = homepage.snapshot;
    const worded = (text: string): PieceSnapshot => ({ ...live, payload: { ...live.payload, text } });
    const edited: PieceSnapshot = { ...live, payload: { ...live.payload, text: `${(live.payload.text ?? "").replace(/\.$/, "")}, and keep the hero image under 200 KB.`, model: live.payload.model }, was: { title: live.title, payload: live.payload } };
    return [
      /* CN-04, `&refs=1`: a comment that names a step, and one that pastes a link to it. */
      ...(refs
        ? [
            row("n1", { ...person("maya", "Maya"), body: "I kept the palette from [Step 4 · Build the homepage](/b2/bakery-homepage#node-b4) and it still builds.", createdAt: "2026-12-01T07:00:00Z" }),
            row("n2", { ...person("kofi", "Kofi"), body: "Same here: https://openbuilds.ai/b2/bakery-homepage#node-b4", createdAt: "2026-12-01T08:00:00Z" }),
          ]
        : []),
      row("c1", { nodeId: homepage.key.kind === "step" ? homepage.key.id : null, body: "Does this work with Tailwind 4?", createdAt: "2026-12-01T09:00:00Z" }),
      row("c2", { ...person("maya", "Maya"), nodeId: "b4", workKind: "quote", snapshot: live as unknown as Record<string, unknown>, body: "This is the line that made the difference for me.", createdAt: "2026-12-01T10:00:00Z" }),
      row("c3", { ...person("lee", "Lee"), nodeId: "b4", workKind: "quote", snapshot: worded("Build the homepage for Crumb, a neighbourhood bakery.") as unknown as Record<string, unknown>, body: "I tried this version of the prompt first.", createdAt: "2026-12-01T11:00:00Z" }),
      row("c4", { ...person("kofi", "Kofi"), nodeId: "b4", workKind: "suggestion", snapshot: edited as unknown as Record<string, unknown>, body: "A size limit stops the hero from slowing the page.", createdAt: "2026-12-01T12:00:00Z" }),
      row("c5", { ...person("kofi", "Kofi"), nodeId: "b5", workKind: "suggestion", snapshot: { ...(step("b5").snapshot), payload: { ...step("b5").snapshot.payload, text: "Put the palette in app/globals.css with @theme. Don't create tailwind.config.js." }, was: { title: step("b5").snapshot.title, payload: { text: "Put the palette in tailwind.config.js." } } } as unknown as Record<string, unknown>, usedAt: "2026-12-02T09:00:00Z", usedBy: "maya", body: "Tailwind 4 has no config file.", createdAt: "2026-12-01T13:00:00Z" }),
      row("c6", { ...person("lee", "Lee"), nodeId: "b6", workKind: "output", mediaPath: "entries/lee/shot.png", mediaKind: "image", body: "Deployed on Netlify instead.", createdAt: "2026-12-01T14:00:00Z" }),
      row("c7", { ...person("lee", "Lee"), nodeId: "b6", workKind: "output", mediaPath: "entries/lee/build-log.txt", mediaKind: "file", body: "The log from my run.", createdAt: "2026-12-01T15:00:00Z" }),
      ...(session ? [row("c8", { ...person("sam", "Sam"), sessionKey: session.key.kind === "session" ? session.key.key : null, body: "This session took me two tries.", createdAt: "2026-12-01T16:00:00Z" })] : []),
      ...(part ? [row("c9", { ...person("maya", "Maya"), partKey: part.key.kind === "part" ? part.key.key : null, body: "The whole part reads well.", createdAt: "2026-12-01T17:00:00Z" })] : []),
      row("c10", { ...person("sam", "Sam"), deletedAt: "2026-12-02T08:00:00Z", createdAt: "2026-12-01T18:00:00Z" }),
      row("c11", { ...person("maya", "Maya"), parentId: "c10", body: "Replying here: it was the Tailwind question, and it is answered above.", createdAt: "2026-12-01T19:00:00Z" }),
    ];
  }, [homepage, session, part, refs]);

  const counts = useMemo<PieceCounts>(() => countsOf(rows), [rows]);
  const client = useMemo(() => {
    const made = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnMount: false, staleTime: Infinity } } });
    made.setQueryData([COMMENTS_KEY, BUILD], { pages: [{ rows, comments: nestComments(rows), nextAfter: null, workAvailable: true }], pageParams: [undefined] });
    made.setQueryData([PART_COUNTS_KEY, BUILD], counts);
    seedBakery(made);
    for (const entry of rows) if (entry.mediaPath) made.setQueryData(["comment-output", entry.mediaPath], entry.mediaKind === "image" ? picture() : null);
    return made;
  }, [rows, counts]);

  useEffect(() => {
    if (!arrive) return;
    const timer = setTimeout(() => appendComment(client, BUILD, row("live", { ...person("lee", "Lee"), nodeId: "b4", body: "Works with Tailwind 4.1 too.", createdAt: new Date().toISOString() })), 300);
    return () => clearTimeout(timer);
  }, [arrive, client]);

  const actions = useMemo<PieceActions>(
    () => ({ build: { id: BUILD, slug: SLUG, title: "Bakery homepage" }, viewerIsBuilder: builder, comment: none, suggest: none, edit: builder ? none : undefined, rebuild: none, save: { isSaved: () => false, toggle: none }, draft: () => ({ kind: "copy", snapshot: {} }) }),
    [builder],
  );

  const [draft, setDraft] = useState<WorkDraft | null>(() => {
    if (box === "quote") return { kind: "quote", piece: homepage.key };
    if (box === "suggest") return { kind: "suggestion", piece: homepage.key, text: `${homepage.snapshot.payload.text ?? ""} Keep the hero image under 200 KB.`, model: homepage.snapshot.payload.model ?? "", tool: homepage.snapshot.payload.tool ?? "" };
    if (box === "offer" && part) return { kind: "offer", piece: part.key };
    if (box === "output") return { ...emptyOutput("text"), text: "Deployed to Netlify: https://crumb-bakery.netlify.app", from: "b6" };
    if (box === "secret") return { ...emptyOutput("text"), text: "NETLIFY_AUTH_TOKEN=" + "nfp_" + "1234567890abcdefghij1234567890", from: "b6", findings: ["a Netlify token"] };
    return null;
  });

  return (
    <QueryClientProvider client={client}>
      <PieceActionsProvider value={actions}>
        <div data-testid="comments-shot" style={{ display: "flex", flexDirection: "column", gap: 32, color: t.text }}>
          {draft ? (
            <div data-testid="shot-box" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <WorkBox draft={draft} directory={directory} build={{ id: BUILD, slug: SLUG }} onChange={setDraft} phone={phone} />
              <div style={{ color: t.text2, fontSize: 13 }}>{deploy.name}</div>
            </div>
          ) : null}
          <Comments build={{ id: BUILD, slug: SLUG }} pieces={directory} request={null} />
          <PieceCountsProvider counts={counts}>
            <StepsList view={view} phone={phone} announce={none} />
          </PieceCountsProvider>
        </div>
      </PieceActionsProvider>
    </QueryClientProvider>
  );
}
