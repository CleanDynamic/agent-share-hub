/* UI-P47 / UI-P48 — /compose/new and /compose/:buildId in the site frame: the
   container.

   NO DRAFT IS CREATED BY OPENING THE PAGE. On /compose/new nothing is written
   until the first change (a title, a description, a picture, a prompt's first
   words, a session, a detail), which creates the build with what has been typed
   and replaces the URL with /compose/{id}. What is typed between the request
   and the record loading is held and written through `patchBuild` once it has.

   EVERY HEADER WRITE GOES THROUGH `useComposeBuild`: `patchBuild` debounces at
   800ms and keeps `completeness` current, and `publish()` carries unsaved edits
   in one write. `publishBuild` is never called here, because a debounced save
   may be in flight.

   THE COVER IS THE BUILD'S EVIDENCE TOO, and its writes live in
   `src/lib/build/composeCover.ts` (the post's media set, then a placed node).

   UI-P48's parts are run by four hooks beside this file: `useComposeNodes`
   (one queue for every node the composer writes, and the overlay that keeps
   them on screen), `useComposePrompts`, `useComposeDetails` and
   `useComposeSessions` (Your sessions and Made with). Publish writes whatever
   they still hold first. This file makes no Supabase call. */

import { useRebuildDiff } from "@/hooks/useRebuildDiff";
import { storedOf } from "@/lib/build";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

import { SeoHead } from "@/components/SeoHead";
import { useMediaSrc } from "@/components/build/MediaFigure";
import { useCrumbNote, useCrumbTitle } from "@/components/shell/useBreadcrumb";
import { useComposeBuild, composeBuildQueryKey } from "@/hooks/useComposeBuild";
import { listHandles } from "@/lib/profile/handles";
import { createBuild, getBuildHeader, getGalleryFacets, hasPlacedStep, MEDIA_MAX_BYTES, mediaKindFor, acceptedMediaTypes } from "@/lib/build";
import type { BuildMedia, BuildPatch } from "@/lib/build";
import {
  addComposerCover,
  coverMediaTypes,
  getComposerCover,
  removeComposerCover,
  replaceComposerCover,
} from "@/lib/build/composeCover";
import { seedFirstSession } from "@/lib/build/firstSession";
import { refreshMakingStats } from "@/lib/build/making";
import { LIVE_NEEDS_TITLE, refusesLiveTitle } from "@/lib/build/publish";
import { modelLabel } from "@/lib/models/registry";
import { sessionDate, sessionSource } from "@/pages/site/drafts/draftsModel";

import { ComposeView, type ComposeSession, type ComposeStatus, type ComposeViewProps } from "./ComposeView";
import {
  isUntitled,
  madeWithChips,
  missingForPublish,
  parseAudience,
  saveState,
  UNTITLED,
} from "./composeModel";
import { useComposeDetails } from "./useComposeDetails";
import { useComposeNodes } from "./useComposeNodes";
import { useComposePrompts } from "./useComposePrompts";
import { useComposeSessions } from "./useComposeSessions";
import { DraftNotStartedError } from "./draftStart";
import { errorLine } from "@/lib/errors/code";
import { BUILD_REPLY_COPY, answeringNote, postBuildReply, readReplyTarget, replyTargetOf, type ReplyTarget } from "@/lib/openbuilds/buildReply";

const coverKey = (buildId: string | undefined) => ["build", "getComposerCover", buildId] as const;

const ACCEPT = coverMediaTypes(acceptedMediaTypes());

/** CA-10: `sessionsActive` says the panel listing the session library is on screen; the library polls only then. */
export function useComposePage({ sessionsActive = true }: { sessionsActive?: boolean } = {}) {
  const { buildId } = useParams<{ buildId: string }>();
  const navigate = useNavigate();
  /* PT-05: the address keeps its query (?tab=post) when the first change swaps /compose/new for /compose/{id}. */
  const location = useLocation();
  const search = useRef(location.search);
  search.current = location.search;
  const queryClient = useQueryClient();
  const compose = useComposeBuild(buildId);
  /* SW-11a: a rebuild draft opens in this composer: its marks (CS-09) and the change set it posts with. */
  const rebuild = useRebuildDiff(compose);
  const { build } = compose;

  /* ── what is typed ── */

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [audience, setAudience] = useState("");
  const form = useRef({ title: "", description: "", audience: "" });

  /** The build id whose fields the inputs already show. Null until one has been read or made here. */
  const hydratedFor = useRef<string | null>(null);

  /** CA-23 P4: Show changes read the build again; the fields are opened on it again, with this tab's unsaved edits over it. */
  const [rehydrateTick, setRehydrateTick] = useState(0);
  const rehydrate = useCallback(() => {
    hydratedFor.current = null;
    setRehydrateTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    if (!build || hydratedFor.current === build.id) return;
    hydratedFor.current = build.id;
    const next = {
      title: isUntitled(build.title) ? "" : build.title,
      description: build.outcome ?? "",
      audience: (build.made_for ?? []).join(", "),
    };
    form.current = next;
    setTitle(next.title);
    setDescription(next.description);
    setAudience(next.audience);
  }, [build, rehydrateTick]);

  /* ── the first change makes the draft ── */

  const creating = useRef<Promise<string> | null>(null);
  /** Edits made before the record could take them. */
  const held = useRef<BuildPatch>({});
  const [createdHere, setCreatedHere] = useState(false);

  /** CA-12 P3: the key of Session 1, made with the draft. Null on a draft that was already there. */
  const firstSession = useRef<string | null>(null);

  const ensureBuild = useCallback((): Promise<string> => {
    if (buildId) return Promise.resolve(buildId);
    if (!creating.current) {
      const { title: typed, description: said, audience: forWho } = form.current;
      creating.current = createBuild({
        title: typed.trim() || UNTITLED,
        outcome: said.trim() ? said : null,
        made_for: parseAudience(forWho),
      })
        .then(async (created) => {
          // Every post has at least one session. It is not worth a failed draft if this one cannot be written.
          firstSession.current = await seedFirstSession(created.id).catch((cause: unknown) => {
            // eslint-disable-next-line no-console -- a deliberate, structured log that its tests assert (SV-26)
            console.error(errorLine("[Compose] Session 1 not made", cause));
            return null;
          });
          hydratedFor.current = created.id;
          setCreatedHere(true);
          // replace: /compose/new must not sit in history, or Back re-enters it and starts a second draft.
          navigate({ pathname: `/compose/${created.id}`, search: search.current }, { replace: true });
          return created.id;
        })
        .catch((cause: unknown) => {
          creating.current = null;
          // eslint-disable-next-line no-console -- a deliberate, structured log that its tests assert (SV-26)
          console.error(errorLine("[Compose] createBuild failed", cause));
          toast.error("Couldn't start the build. Try again.");
          // CA-10: said once, here; a caller that failed only because of this says nothing more (sayFailed).
          throw new DraftNotStartedError(cause);
        });
    }
    return creating.current;
  }, [buildId, navigate]);

  const edit = useCallback(
    (patch: BuildPatch) => {
      if (buildId && compose.isOwner) {
        compose.patchBuild(patch);
        return;
      }
      held.current = { ...held.current, ...patch };
      ensureBuild().catch(() => undefined);
    },
    [buildId, compose, ensureBuild],
  );

  useEffect(() => {
    if (!compose.isOwner || Object.keys(held.current).length === 0) return;
    const patch = held.current;
    held.current = {};
    compose.patchBuild(patch);
  }, [compose, compose.isOwner]);

  /* UX-01 P2: a live build's title cannot be emptied. The field keeps the last saved title and says so, at once. */
  const [titleError, setTitleError] = useState<string | null>(null);
  const onTitle = (value: string) => {
    if (build && refusesLiveTitle(build.status, value)) {
      form.current.title = build.title;
      setTitle(build.title);
      setTitleError(LIVE_NEEDS_TITLE);
      return;
    }
    setTitleError(null);
    form.current.title = value;
    setTitle(value);
    edit({ title: value.trim() || UNTITLED });
  };
  const onDescription = (value: string) => {
    form.current.description = value;
    setDescription(value);
    edit({ outcome: value.trim() ? value : null });
  };
  const onAudience = (value: string) => {
    form.current.audience = value;
    setAudience(value);
    edit({ made_for: parseAudience(value) });
  };

  useCrumbTitle(title.trim() || UNTITLED);

  /* ── the cover ── */

  const coverQuery = useQuery<BuildMedia | null>({
    queryKey: coverKey(buildId),
    queryFn: () => getComposerCover(buildId as string),
    enabled: Boolean(buildId) && compose.isOwner,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  const coverMedia = coverQuery.data ?? null;
  const coverUrl = useMediaSrc(coverMedia, 1200);

  const [adding, setAdding] = useState<number | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const onFiles = async (files: File[]) => {
    const file = files[0];
    if (!file || adding !== null) return;
    const kind = mediaKindFor(file.type);
    if (kind !== "image" && kind !== "video") {
      setMediaError("Add an image or a short video.");
      return;
    }
    if (file.size > MEDIA_MAX_BYTES) {
      setMediaError(`File: ${Math.round(MEDIA_MAX_BYTES / (1024 * 1024))} MB max`);
      return;
    }
    setMediaError(null);
    setAdding(0);
    try {
      const id = await ensureBuild();
      const onProgress = (fraction: number) => setAdding(fraction);
      const media = coverMedia
        ? await replaceComposerCover({ buildId: id, file, onProgress, current: coverMedia })
        : await addComposerCover({ buildId: id, file, onProgress });
      queryClient.setQueryData(coverKey(id), media);
      await queryClient.invalidateQueries({ queryKey: composeBuildQueryKey(id) });
    } catch (cause) {
      // eslint-disable-next-line no-console -- a deliberate, structured log that its tests assert (SV-26)
      console.error("[Compose] cover failed", cause);
      setMediaError("Couldn't add the cover. Try again.");
    } finally {
      setAdding(null);
    }
  };

  const onRemoveCover = async () => {
    if (!buildId || !coverMedia) return;
    try {
      await removeComposerCover(buildId, coverMedia);
      queryClient.setQueryData(coverKey(buildId), null);
      await queryClient.invalidateQueries({ queryKey: composeBuildQueryKey(buildId) });
    } catch (cause) {
      // eslint-disable-next-line no-console -- a deliberate, structured log that its tests assert (SV-26)
      console.error("[Compose] cover removal failed", cause);
      setMediaError("Couldn't remove the cover. Try again.");
    }
  };

  /* ── UI-P48: prompts, sessions, made with, more details ── */

  const nodes = useComposeNodes(buildId, compose.tree);
  const sessions = useComposeSessions({
    buildId,
    owner: compose.isOwner,
    canClaim: !build || build.status === "draft",
    ensureBuild,
    recordMadeWith: build?.made_with ?? [],
    libraryActive: sessionsActive,
  });
  // Your sessions lists the library newest first and numbers it oldest first,
  // so a session keeps its number as new ones arrive, and a prompt's source
  // line in Prompts ("Session 3 · Sonnet 5.5") names the same session.
  const numbered = useMemo(() => [...sessions.library].reverse(), [sessions.library]);
  const prompts = useComposePrompts({
    buildId,
    nodes,
    ensureBuild,
    sessions: numbered,
    sessionPrompts: sessions.promptsOf,
    onSessionUsed: sessions.claimForBuild,
  });
  const details = useComposeDetails({ build, hydrate: !createdHere, nodes, ensureBuild, edit });

  const now = Date.now();
  const sessionViews: ComposeSession[] = sessions.library.map((session, index) => {
    const { prompts: read, error } = sessions.promptsState(session.id);
    return {
      id: session.id,
      number: sessions.library.length - index,
      label: sessionSource(session),
      modelKnown: session.modelName !== null,
      date: sessionDate(session.createdAt, now),
      prompts: read
        ? read.map((prompt) => ({ ordinal: prompt.ordinal, text: prompt.text, added: prompts.isAdded(session.id, prompt.sourceRef.index) }))
        : null,
      promptsError: error,
    };
  });
  const madeWith = madeWithChips(sessions.sessions, sessions.madeWith);

  /* ── CM-06 Part 4: Build a reply ── */

  /* `?reply=<post id>`: the build is made in reply to a post. The address keeps it from /compose/new to /compose/{id}. */
  const replyTo = replyTargetOf(location.search);
  const replyTarget = useQuery({ queryKey: ["openbuilds", "readReplyTarget", replyTo], queryFn: () => readReplyTarget(replyTo as string), enabled: replyTo !== null, staleTime: 300_000 });
  const replied = useRef(false);
  /* CN-07 (H10): said after the breadcrumb, until the build is posted. */
  const answering = useMemo(() => (replyTarget.data ? answeringNote(replyTarget.data) : null), [replyTarget.data]);
  useCrumbNote(answering);

  /** The reply carrying the posted build, once. A reply that didn't send can be sent again without posting the build again. */
  const sendReply = async (target: ReplyTarget, builtId: string): Promise<void> => {
    if (replied.current) return;
    replied.current = true;
    try {
      await postBuildReply(target.id, builtId);
      void queryClient.invalidateQueries({ queryKey: ["posts"] });
      toast(BUILD_REPLY_COPY.posted, { action: { label: "Open post", onClick: () => navigate(`/openbuilds/topics/${target.id}`) } });
    } catch (cause) {
      replied.current = false;
      // eslint-disable-next-line no-console -- a deliberate, structured log, as publish's own
      console.error("[Compose] build reply failed", cause);
      toast.error(BUILD_REPLY_COPY.failed, { action: { label: "Retry", onClick: () => void sendReply(target, builtId) } });
    }
  };

  /* ── publish ── */

  /* A step is any placed node that is not a gap: a prompt, an agent, a file, a tool or a result. */
  const hasStep = useMemo(() => hasPlacedStep(nodes.tree), [nodes.tree]);
  const missing = useMemo(() => missingForPublish({ title, hasStep }), [title, hasStep]);

  /* CN-07 (H10): `reply` is Post and reply: the build, then its reply in the topic it answers. Post leaves the topic alone. */
  const onPublish = async (reply: boolean): Promise<void> => {
    // What is still waiting to be written goes first, and is counted.
    await Promise.all([prompts.flush(), details.flush()]);
    const needed = missingForPublish({ title, hasStep: hasPlacedStep(nodes.current()) });
    // CA-25: the checklist names what is missing before Publish gets here; this only keeps an unfinished build from going live.
    if (needed.length > 0) return;
    try {
      const row = rebuild.isRebuild ? await compose.publish(null, rebuild.changes ? storedOf(rebuild.changes) : undefined) : await compose.publish();
      try {
        await refreshMakingStats(row.id);
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate, structured log that its tests assert (SV-26)
        console.warn("[Compose] making stats not refreshed", cause);
      }
      await queryClient.invalidateQueries({ queryKey: composeBuildQueryKey(row.id) });
      if (reply && replyTarget.data) await sendReply(replyTarget.data, row.id);
      // CM-04: publishing posts nothing. A still-open mark stays on the build; its builder asks for help with it from the piece.
    } catch (cause) {
      // eslint-disable-next-line no-console -- a deliberate, structured log that its tests assert (SV-26)
      console.error("[Compose] publish failed", cause);
      toast.error("Couldn't post the build. Try again.", { action: { label: "Retry", onClick: () => void onPublish(reply) } });
    }
  };

  const live = build !== null && build.status !== "draft";
  /* CN-12: who posting it told: the builder it was rebuilt from (`rc_notify_build_visible`), unless that is you. */
  const parentId = live ? (build?.parent_build_id ?? null) : null;
  const told = useQuery({
    queryKey: ["build", "readToldOfRebuild", parentId],
    queryFn: async () => {
      const source = await getBuildHeader(parentId as string);
      return source && source.creator_id !== build?.creator_id ? ((await listHandles([source.creator_id])).get(source.creator_id) ?? null) : null;
    },
    enabled: parentId !== null,
    staleTime: 300_000,
    refetchOnWindowFocus: false,
  });
  const published = useMemo(() => {
    if (!build || !live) return null;
    return { slug: build.slug, told: told.data ?? null };
  }, [build, live, told.data]);

  /* ── the audiences the Gallery already knows ── */

  const facets = useQuery({
    queryKey: ["build", "getGalleryFacets"],
    queryFn: getGalleryFacets,
    staleTime: 300_000,
    refetchOnWindowFocus: false,
  });
  const audienceOptions = useMemo(() => (facets.data?.roles ?? []).map((role) => role.value), [facets.data]);

  /* ── the page's state ── */

  const status: ComposeStatus = !buildId
    ? "ready"
    : compose.loadError
      ? "error"
      : compose.isLoading
        ? createdHere ? "ready" : "loading"
        : !build || !compose.isOwner
          ? "notFound"
          : "ready";

  const viewProps: ComposeViewProps = {
    status,
    onRetry: () => void queryClient.invalidateQueries({ queryKey: composeBuildQueryKey(buildId) }),
    title,
    onTitle,
    titleError,
    titleLive: build !== null && (build.status === "published" || build.status === "gallery"),
    description,
    onDescription,
    audience,
    onAudience,
    audienceOptions,
    /* CA-10: while a failed save is being tried again it reads as saving; it reads as not saved once it has stopped,
       with the reason and the code, and Try again sends it again. */
    save: saveState({ isSaving: compose.isSaving || Boolean(compose.saveError && !compose.saveFailure), saveError: compose.saveFailure, lastSavedAt: compose.lastSavedAt }),
    lastSavedAt: compose.lastSavedAt,
    onRetrySave: () => (compose.saveFailure ? compose.retrySave() : compose.patchBuild({ title: title.trim() || UNTITLED })),
    missing,
    intakeHref: buildId ? null : "/compose/start",
    slug: build?.slug ?? null,
    published,
    publishing: compose.isPublishing,
    onPublish: (options) => void onPublish(options?.reply === true),
    cover: coverMedia ? { url: coverUrl, kind: coverMedia.kind === "video" ? "video" : "image" } : null,
    adding,
    mediaError,
    accept: ACCEPT,
    onFiles: (files) => void onFiles(files),
    onRemoveCover: () => void onRemoveCover(),
    prompts: prompts.rows,
    focusPrompt: prompts.focus,
    onPromptText: prompts.setText,
    onMovePrompt: prompts.move,
    onRemovePrompt: prompts.remove,
    onWritePrompt: prompts.write,
    onDropPrompt: prompts.drop,
    sessionsStatus: sessions.status,
    onRetrySessions: sessions.retry,
    sessions: sessionViews,
    onSessionsOpen: sessions.setOpenIds,
    onRetrySessionPrompts: sessions.retryPrompts,
    onAddSessionPrompt: prompts.add,
    onSetSessionModel: (sessionId, model) =>
      void sessions.setModel(sessionId, model).then((saved) => {
        if (saved) prompts.relabel(sessionId, modelLabel(model));
      }),
    madeWith,
    onToggleMadeWith: sessions.toggleMadeWith,
    onAddMadeWith: sessions.addMadeWith,
    details: details.details,
    onDetail: details.setDetail,
    onTopicSourceSwitch: details.setAllowAsTopicSource,
    onSuggestionsFrom: details.setSuggestionsFrom,
    answering,
  };

  /** G22: every typed edit still in its debounce, written now (the write guard holds it while the session is refused). */
  const flushTyped = () => Promise.all([prompts.flush(), details.flush()]).then(() => undefined);
  return { viewProps, missing, build, tree: nodes.tree, compose, rebuild, ensureBuild, firstSession, buildId, nodes, sessions, prompts, rehydrate, flushTyped };
}

export function ComposePage() {
  const { viewProps } = useComposePage();
  return (
    <>
      <SeoHead title="Compose" description="Write your build." path="/compose" noIndex />
      {/* This screen has no window to choose in: posting a build that answers a topic posts its reply too, as it always has. */}
      <ComposeView {...viewProps} onPublish={() => viewProps.onPublish({ reply: true })} />
    </>
  );
}

export default ComposePage;
