import { Suspense, lazy, type ReactNode } from "react";
import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import "@/lib/routing/backLayers";
import { BrowserRouter, Navigate, Route, useLocation, useParams, Routes } from "react-router-dom";
import { AddToCollectionHost } from "@/components/library/AddToCollectionHost";
import { connectErrorReporting } from "@/lib/errors/wire";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { ShareMenuProvider } from "@/components/share/ShareMenuProvider";
import { RepostProvider } from "@/components/reposts/RepostProvider";
import { ReblogComposeProvider } from "@/contexts/ReblogComposeContext";
import { IdleMount } from "@/lib/routing/IdleMount";
import { UploadPickerProvider } from "@/contexts/UploadPickerContext";
import { Layout } from "@/components/Layout";
import { AdminRoute } from "@/components/AdminRoute";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ConnectionBanner } from "@/components/ConnectionBanner";
import { RouteBoundary } from "@/components/routing/RouteBoundary";
import { KeepSearchRedirect } from "@/components/routing/KeepSearchRedirect";
import { SOLVERS_ADDRESSES, SOLVERS_LANDING } from "@/lib/routing/retiredRoutes";
import { SearchRedirect } from "@/components/routing/SearchRedirect";
import { CreatorRedirect } from "@/components/routing/CreatorRedirect";
import { QUERY_DEFAULTS } from "@/lib/query/client";
import { CACHE_VERSION, MAX_AGE_MS, createKeptCache, shouldKeep } from "@/lib/query/persist";
import { RouteWarmup } from "@/lib/routing/RouteWarmup";
import { PageChangeProvider } from "@/lib/routing/PageChangeProvider";
import { PhoneInteractions } from "@/components/shell/PhoneInteractions";
import { ScrollKeeper } from "@/lib/routing/ScrollKeeper";
import { ROUTE_TABLE } from "@/lib/routing/routeTable";
import { preloadComposeRoute } from "./pages/site/compose/preload";
import { SignInDialogHost } from "./pages/site/signin/SignInDialogHost";
import { SessionListener } from "@/components/pagestate/SessionListener";
import { SignInRedirect } from "./pages/site/signin/SignInRedirect";
import { PRIVACY_REVIEWED, TERMS_REVIEWED } from "@/content/legal/reviewed";

/** SV-26 P2: the composer's route, which holds the build layer's reads, loads with the composer and not with the first page. */
const ComposeRoute = lazy(() => preloadComposeRoute().then((m) => ({ default: m.ComposeRoute })));
/** SV-26 P2: these draw nothing when the page opens; each loads once the browser is idle (IdleMount). */
const Toaster = lazy(() => import("@/components/ui/toaster").then((m) => ({ default: m.Toaster })));
/* The second toaster (sonner) too: `IdleSonner` shows any toast raised before it arrived, so none is lost. */
const Sonner = lazy(() => import("@/components/ui/idleSonner").then((m) => ({ default: m.IdleSonner })));
const PresenceProvider = lazy(() => import("@/components/PresenceProvider").then((m) => ({ default: m.PresenceProvider })));
const QuotableSelectionProvider = lazy(() =>
  import("@/components/quoting/QuotableSelectionProvider").then((m) => ({ default: m.QuotableSelectionProvider })),
);
const About = lazy(() => import("./pages/About"));
const ContentRedirect = lazy(() => import("@/components/routing/ContentRedirect"));
const ContentOrReblogRoute = lazy(() => import("@/components/routing/ContentOrReblogRoute"));
const ProjectDetail = lazy(() => import("./pages/ProjectDetail"));
const Admin = lazy(() => import("./pages/Admin"));
/* SV-23: /dev/backfill-counts, the one-off count of existing builds. Not a dev-only page: it runs in production, behind AdminRoute. */
const BackfillCounts = lazy(() => import("./pages/dev/BackfillCounts"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));


const AuthCallback = lazy(() => import("./pages/AuthCallback"));

const Onboarding = lazy(() => import("./pages/Onboarding"));
const OnboardingProfile = lazy(() => import("./pages/OnboardingProfile"));


const LibraryPage = lazy(ROUTE_TABLE.library.load as () => Promise<{ default: React.ComponentType }>);
const CollectionDetailRoute = lazy(() => import("./pages/CollectionDetail"));
// UX-12 P5: the 404 page is the site's own now (src/pages/NotFound.tsx was Lovable's default).
const NotFound = lazy(() => import("./pages/site/notfound/NotFoundPage"));

const MessagesPage = lazy(() => import("./pages/Messages"));
const CollectionDetail = lazy(() => import("./pages/CollectionDetail"));
// LearningPathDetail removed from UI
const ApiDocs = lazy(() => import("./pages/ApiDocs"));

// UI-P46 — /drafts is the new page (builds and sessions); the old one, which reads
// content_items and content_blocks, is routed at /drafts/posts unchanged.
const DraftsPage = lazy(ROUTE_TABLE.drafts.load as () => Promise<{ default: React.ComponentType }>);
// MC-14: a help post or reply a connected tool prepared, reviewed and posted by its builder.
const PreparedPostPage = lazy(() => import("./pages/site/drafts/PreparedPostPage"));
// UX-15: Settings, its own chunk.
const SettingsPage = lazy(ROUTE_TABLE.settings.load as () => Promise<{ default: React.ComponentType }>);
const PostPreviewPage = lazy(() => import("./pages/PostPreview"));
const PublishMetadata = lazy(() => import("./pages/PublishMetadata"));
const ContentEditPage = lazy(() => import("./pages/ContentEdit"));

// The gallery. Its own chunk: a reader who never opens it never pays for the
// card bodies. Reachable from the primary navigation (RC-P05), directly, and
// from the publish confirmation.

// RC-P05 — the OpenBuilds board. Its own chunk, like every route the RC series
// adds (CONTRACT §2.6).
const OpenBuildsPage = lazy(ROUTE_TABLE.openbuilds.load as () => Promise<{ default: React.ComponentType }>);
/** UX-05: /openbuilds/posts/:id was never a page; a topic is at /openbuilds/topics/:id. */
function TopicRedirect() {
  const { id = "" } = useParams();
  return <KeepSearchRedirect to={`/openbuilds/topics/${id}`} />;
}
const SpacePage = lazy(ROUTE_TABLE.space.load as () => Promise<{ default: React.ComponentType }>);
// UX-06: a post's page.
const PostPage = lazy(ROUTE_TABLE.post.load as () => Promise<{ default: React.ComponentType }>);
// RC-P14 — a build's family of rebuilds, at /b2/:slug/lineage and, for the old
// address, /b/:slug/lineage. Its own chunk, like every route the RC series adds.

// RC-P23 — progress and the maker's build numbers, signed in only. Its own
// chunk: nobody reading the gallery pays for the XP panels or the table. The
// route asks for a session and nothing more: it used to require
// profiles.is_creator, a legacy flag nothing in the app sets, so the frame's
// level chip (every signed-in reader's way here) bounced them to Home, and a
// direct load raced the profile fetch and bounced creators too.
const Analytics = lazy(() => import("./pages/Analytics"));
// UI-P27 — Home in the site frame. Its own chunk, so the entry bundle keeps the
// legacy Home alone; the site page is the only one.
function OldLineageRedirect() {
  const { slug } = useParams();
  return <Navigate to={`/b2/${slug}/lineage`} replace />;
}
const HomePage = lazy(ROUTE_TABLE.home.load as () => Promise<{ default: React.ComponentType }>);
// UI-P28: the Gallery in the site frame; its own chunk, rendered directly. SV-11: it is Builds.
const BuildsPage = lazy(ROUTE_TABLE.gallery.load as () => Promise<{ default: React.ComponentType }>);
// CN-08 H27: a topic's page, which is Builds held to a fact or two.
const TopicPage = lazy(ROUTE_TABLE.topicPage.load as () => Promise<{ default: React.ComponentType }>);
// UI-P29: the Build page in the site frame; its own chunk, rendered directly.
const BuildSitePage = lazy(ROUTE_TABLE.build.load as () => Promise<{ default: React.ComponentType }>);
// UI-P31: Rebuild and lineage in the site frame; their own chunks, rendered directly.
const RebuildSitePage = lazy(() => import("./pages/site/rebuild/RebuildPage"));
const LineageSitePage = lazy(() => import("./pages/site/rebuild/LineagePage"));
// CA-13 P9 — two builds of the same thing, side by side.
const CompareSitePage = lazy(() => import("./pages/site/compare/ComparePage"));
// UI-P34: the Profile in the site frame; its own chunk, rendered directly.
const ProfileSitePage = lazy(ROUTE_TABLE.profile.load as () => Promise<{ default: React.ComponentType }>);
const FollowersSitePage = lazy(ROUTE_TABLE.followers.load as () => Promise<{ default: React.ComponentType }>);
const FollowingSitePage = lazy(ROUTE_TABLE.following.load as () => Promise<{ default: React.ComponentType }>);
// UI-P35: Activity in the site frame; its own chunk (it draws a chart), rendered directly.
const ActivitySitePage = lazy(() => import("./pages/site/activity/ActivityPage"));
// UX-12 P2: the legal pages, from the route table so the route and the prefetch share one import.
const PrivacySitePage = lazy(ROUTE_TABLE.privacy.load as () => Promise<{ default: React.ComponentType }>);
const TermsSitePage = lazy(ROUTE_TABLE.terms.load as () => Promise<{ default: React.ComponentType }>);
const RulesSitePage = lazy(ROUTE_TABLE.rules.load as () => Promise<{ default: React.ComponentType }>);
const ReportSitePage = lazy(ROUTE_TABLE.report.load as () => Promise<{ default: React.ComponentType }>);
const ContactSitePage = lazy(ROUTE_TABLE.contact.load as () => Promise<{ default: React.ComponentType }>);
// The heaviest page in the application. Lazy so it never enters the initial bundle.
const Compose = lazy(() => import("./pages/Compose"));
// The intake step (paste a transcript, a repo), now at /compose/start. Its own
// chunk, so nothing else pays for it.
const ComposeNew = lazy(() => import("./pages/ComposeNew"));
// UI-P47 — the legacy workspace, exactly as before, for the flows the new composer
// does not handle (a rebuild, anything arriving with a `from` parameter).
const OUTSIDE_FRAME_FALLBACK = <div style={{ position: "fixed", inset: 0, background: "var(--bg)" }} />;
const legacyCompose = (
  <Suspense fallback={<div style={{ position: "fixed", inset: 0, background: "var(--bg)" }} />}>
    <Compose />
  </Suspense>
);
// The door into a rebuild: resolve a slug, fork it, hand the creator to their
// own workspace. Its own chunk — it is two queries and a sentence, and nothing
// that is not rebuilding should carry it.

// The Build File kit: two documents and the three steps that use them. Its
// own chunk — the prose is only read by someone who came to import a build.
const ImportPage = lazy(() => import("./pages/ImportPage"));
// EX-P03 — the OAuth consent screen. Its own chunk: the backend's authorization
// path points every third-party application here, but a reader who never
// authorizes one should not carry the page, and nothing in the application links
// to it — it is arrived at from somebody else's product.
/* CN-04: /embed/b2/:slug, a piece as a small read-only card for another site's frame. */
const EmbedPiece = lazy(() => import("./pages/site/embed/EmbedPiece"));
const OAuthConsent = lazy(() => import("./pages/OAuthConsent"));
// UI-P45 — /connect in the site frame: the connector guide, inline. Its own chunk.
const ConnectSitePage = lazy(() => import("./pages/site/connect/ConnectPage"));
/* Prompt 9, G19: asked to accept changed terms. Loaded only once both legal texts are marked reviewed; until then nothing is fetched. */
const AcceptTermsDialog = PRIVACY_REVIEWED && TERMS_REVIEWED ? lazy(() => import("./pages/site/legal/AcceptTermsDialog")) : null;

/* BG-P07 — /dev/kit, the control-kit review page.

   GUARDED SO IT NEVER SHIPS. Vite replaces `import.meta.env.DEV` with the
   literal `false` in a production build, which makes this a `false ? … : null`
   whose live branch Rollup then eliminates — taking the dynamic import with it,
   so no chunk for the page is emitted at all. A route merely left unreachable
   would still ship the code; this does not.

   It is lazy for the same reason every heavy route here is, and it is linked
   from nowhere. BG-P30's audit and the prompts after it reach it by URL. */
const Kit = import.meta.env.DEV ? lazy(() => import("./pages/dev/Kit")) : null;

/* UI-P01 — /dev/kit/components and /dev/kit/pages/:page, the compare pages
   `npm run audit:design` screenshots against design/reference/. Guarded exactly
   like /dev/kit above, and for the same reason: they import the sample-data
   fixtures, which must not exist in a production bundle. */
const KitComponents = import.meta.env.DEV ? lazy(() => import("./pages/dev/KitComponents")) : null;
const KitPages = import.meta.env.DEV ? lazy(() => import("./pages/dev/KitPages")) : null;
/* Prompts 17 and 18: /dev/kit/phone, the phone pieces and the icon set at 390. */
const KitPhone = import.meta.env.DEV ? lazy(() => import("./pages/dev/KitPhone")) : null;
/* MS-00: /dev/map-sandbox, the map sandbox's fixtures, where every MS prompt shows its work. Guarded the same way. */
const DevMapSandbox = import.meta.env.DEV ? lazy(() => import("./pages/dev/DevMapSandbox")) : null;
/* MV-00: /dev/map-visualiser, the Map visualiser's four example builds, where MV-02 to MV-07 show their work. Guarded the same way. */
const MapVisualiserDemo = import.meta.env.DEV ? lazy(() => import("./pages/dev/MapVisualiserDemo")) : null;
/* LG-04: /dev/logos, a board of every logo: the tool list, the model makers and the stack facet. Guarded the same way. */
const LogosBoard = import.meta.env.DEV ? lazy(() => import("./pages/dev/LogosBoard")) : null;

/* BG-P14 — /dev/wide, the wide-layout demo.

   GUARDED THE SAME WAY AND FOR THE SAME REASON as /dev/kit above: Vite
   replaces `import.meta.env.DEV` with the literal `false` in a production
   build, Rollup eliminates the dead branch, and no chunk for the page is
   emitted at all.

   REGISTERED INSIDE <Layout />, UNLIKE /dev/kit, because the thing it exists
   to show is the frame around the page. The wide-route table
   (src/components/shell/wideRoutes.ts) carries its path under the same DEV
   guard. RC-P06 deleted its second path, /dev/wide/rail, with the right rail
   it demonstrated. */
const WideDemo = import.meta.env.DEV ? lazy(() => import("./pages/dev/WideDemo")) : null;
/* UI-P37: one retry, not three. TanStack's default backs off for about seven
   seconds before a panel may say "That didn't load.", seven seconds of skeleton;
   one retry is about one. A refusal is never retried: asking again changes nothing. */
/* CA-10 (CA-09 F10): a default staleTime of 30 s, so coming back to the tab re-reads only what is older than that,
   not every query on screen. */
/* SV-01: every query and mutation that gives up, and every uncaught error and rejection, is told to reportError. */
const errorReporting = connectErrorReporting();
if (typeof window !== "undefined") errorReporting.listen(window);

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: errorReporting.queryError }),
  mutationCache: new MutationCache({ onError: errorReporting.mutationError }),
  defaultOptions: {
    // The retry rule is QUERY_DEFAULTS.retry (lib/query/client.ts): once, never after a refusal or a timeout.
    queries: { ...QUERY_DEFAULTS },
  },
});

/* SV-03 P7: the first screens are kept across a reload (src/lib/query/persist.ts says what, and for whom). */
const keptCache = typeof window === "undefined" ? null : createKeptCache();
const NO_PERSISTER = { persistClient: async () => undefined, restoreClient: async () => undefined, removeClient: async () => undefined };

/** CN-04: any site can frame /embed, so nothing there may ask for a password or an agreement. */
const NotEmbedded = ({ children }: { children: ReactNode }) => (useLocation().pathname.startsWith("/embed/") ? null : <>{children}</>);

const App = () => (
  <ErrorBoundary>
    {/* BG-P18b. `<BlobBackground />` stood here and painted the page: a fixed
        inset-0 div carrying a hard-coded #25252F ground under a 20px dot grid,
        in BOTH themes. That is what put three light panels on a dark dotted
        field with Noon selected — two themes on one screen, which the
        theme's first rule forbids outright. The ground is now `--bg` on
        html/body/#root and nothing else paints behind the frame.

        THE WRAPPER STAYS. Its `position: relative; z-index: 1` existed to lift
        the app above that fixed background, but it is also the stacking
        context every portalled overlay in the application has been positioned
        against; removing it is a structural change to an existing layout
        element for no visual gain. */}
    <div style={{ position: "relative", zIndex: 1 }}>
    {/* SV-26 P2: no HelmetProvider. On React 19 react-helmet-async's provider draws its children and nothing else (each
        Helmet hoists its own tags), so it only put the library into the first download. */}
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: keptCache ?? NO_PERSISTER,
        maxAge: MAX_AGE_MS,
        buster: CACHE_VERSION,
        dehydrateOptions: { shouldDehydrateQuery: shouldKeep },
      }}
    >
      {/* SV-26 P2: no app-wide TooltipProvider: a Tooltip brings its own when none is above it (components/ui/tooltip.tsx). */}
      <>
        <IdleMount>
          <Toaster />
        </IdleMount>
        <IdleMount>
          <Sonner />
        </IdleMount>
        {/* SV-04: navigation runs as a transition, so the page on screen stays while the next one's code loads. */}
        <BrowserRouter future={{ v7_startTransition: true }}>
          <ThemeProvider>
          <AuthProvider>
            <IdleMount>
              <PresenceProvider />
            </IdleMount>
            <ConnectionBanner />
            <ShareMenuProvider>
            <ReblogComposeProvider>
            <UploadPickerProvider>
            <IdleMount>
              <QuotableSelectionProvider />
            </IdleMount>
            {/* RC-P18 — the one "Add to a collection" dialog, opened from the
                Save toast; addToCollection.ts says why it lives here. */}
            <AddToCollectionHost />
            <RouteWarmup />
            <ScrollKeeper />
            <PhoneInteractions />
            {/* SV-04: inside the frame, the one boundary is AppShell's (the matched route's Placeholder). This one is
                for the routes drawn without the frame (sign in, the legacy workspaces, consent, the dev pages), which
                wait on the ground colour, as they did. */}
            <PageChangeProvider>
            {/* RP-03: the repost window, over every page and viewer. */}
            <RepostProvider>
            <Suspense fallback={OUTSIDE_FRAME_FALLBACK}>
            <Routes>
              <Route element={<Layout />}>
                <Route
                  path="/"
                  element={
                    <RouteBoundary>
                          <HomePage />
                        </RouteBoundary>
                  }
                />
                {/* RC-P05 — the old discovery addresses. Each one duplicated
                    the Gallery, so each now lands on it (hicks-law › Remedies
                    1 Remove); the addresses stay reachable so a bookmark is
                    not a 404. UX-11: they keep the search string and the hash,
                    as /search does. */}
                <Route path="/browse" element={<KeepSearchRedirect to="/builds" />} />
                <Route path="/discover" element={<KeepSearchRedirect to="/builds" />} />
                <Route path="/discover-legacy" element={<KeepSearchRedirect to="/builds" />} />
                <Route path="/recent" element={<KeepSearchRedirect to="/builds" />} />
                <Route path="/fyp" element={<KeepSearchRedirect to="/builds" />} />
                <Route path="/search" element={<SearchRedirect />} />
                <Route path="/category/:slug" element={<KeepSearchRedirect to="/builds" />} />
                {/* CN-01 L3: the previous publishing tool is gone. Its addresses land on the composer. */}
                <Route path="/upload" element={<KeepSearchRedirect to="/compose/new" />} />
                <Route path="/upload/blueprint" element={<KeepSearchRedirect to="/compose/new" />} />
                <Route path="/upload/blog" element={<KeepSearchRedirect to="/compose/new" />} />
                {/* UX-11: every form of /upload/bounty, with or without ?id, lands on Drafts. Old bounty drafts stay in the database, unopened. */}
                <Route path="/upload/bounty" element={<Navigate to="/drafts" replace />} />
                <Route path="/about" element={<About />} />
                <Route path="/privacy" element={<PrivacySitePage />} />
                <Route path="/terms" element={<TermsSitePage />} />
                <Route path="/rules" element={<RulesSitePage />} />
                <Route path="/report" element={<ReportSitePage />} />
                <Route path="/contact" element={<ContactSitePage />} />
                <Route path="/api-docs" element={<ApiDocs />} />
                <Route path="/content/:id" element={<ContentRedirect />} />
                <Route path="/b/:id" element={<ContentOrReblogRoute />} />
                <Route path="/b/:id/thread" element={<ContentOrReblogRoute mode="thread" />} />
                {/* UX-08 P5: the solvers board and the legacy leaderboard (/b/:id/leaderboard) are retired: the three addresses
                    land on OpenBuilds (see the routes with the other OpenBuilds addresses). */}
                {/* RC-P14 — the old lineage address. It drew remix lineage; it
                    now lands on /b2/:slug/lineage when the slug names a build,
                    and says there is no build at it otherwise. */}
                <Route path="/b/:slug/lineage" element={<OldLineageRedirect />} />
                <Route path="/content/:id/edit" element={<ProtectedRoute requireCreator><ContentEditPage /></ProtectedRoute>} />
                <Route path="/project/:id" element={<ProjectDetail />} />
                {/* RC-P22 — one address for each thing. The old creator page,
                    the old uploads list and the old saves list duplicated
                    the profile and the Library (hicks-law › Remedies 1
                    Remove), so each address lands on its one home; the
                    creator's handle is carried across. The page files stay
                    until RC-P29 deletes them. */}
                <Route path="/creator/:username" element={<CreatorRedirect />} />
                <Route path="/creator" element={<Navigate to="/profile" replace />} />
                <Route path="/my-uploads" element={<Navigate to="/profile" replace />} />
                <Route path="/saved" element={<Navigate to="/library" replace />} />
                <Route path="/collections/:slug" element={<CollectionDetail />} />
                {/* /path/:id route removed */}
                <Route path="/admin/login" element={<AdminLogin />} />
                <Route path="/admin" element={<AdminRoute><Admin /></AdminRoute>} />
                <Route path="/dev/backfill-counts" element={<AdminRoute><BackfillCounts /></AdminRoute>} />
                {/* G6: the four entrance pages are one dialog now (SignInDialogHost, below the routes). Each old address opens
                    Home with the dialog on its view, carrying the query, the path's token and the hash, so an emailed
                    link's token reaches the view whole. /auth/callback is not part of it. */}
                <Route path="/signup" element={<SignInRedirect view="signup" />} />
                <Route path="/login" element={<SignInRedirect view="login" />} />
                <Route path="/auth/callback" element={<AuthCallback />} />
                <Route path="/verify-email" element={<SignInRedirect view="verify" />} />
                <Route path="/verify-email/:token" element={<SignInRedirect view="verify" />} />
                <Route path="/reset-password" element={<SignInRedirect view="reset" />} />
                <Route path="/reset-password/:token" element={<SignInRedirect view="reset" />} />
                <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
                <Route path="/onboarding/profile" element={<ProtectedRoute><OnboardingProfile /></ProtectedRoute>} />
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <RouteBoundary>
                            <ProfileSitePage />
                          </RouteBoundary>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profile/:handle"
                  element={
                    <RouteBoundary>
                          <ProfileSitePage />
                        </RouteBoundary>
                  }
                />
                {/* UX-10 P5b: a person's followers and the people they follow. */}
                <Route path="/profile/:handle/followers" element={<RouteBoundary><FollowersSitePage /></RouteBoundary>} />
                <Route path="/profile/:handle/following" element={<RouteBoundary><FollowingSitePage /></RouteBoundary>} />
                <Route path="/library" element={<ProtectedRoute><LibraryPage /></ProtectedRoute>} />
                <Route path="/library/collections/:collectionId" element={<CollectionDetailRoute />} />
                <Route path="/library/:handle/collections/:collectionId" element={<CollectionDetailRoute />} />
                <Route path="/library/:handle" element={<LibraryPage />} />
                
                <Route path="/drafts" element={<ProtectedRoute><DraftsPage /></ProtectedRoute>} />
                <Route path="/drafts/prepared/:id" element={<ProtectedRoute><RouteBoundary><PreparedPostPage /></RouteBoundary></ProtectedRoute>} />
                {/* UI-P46 — the content path stays live (RULES §3). PublishMetadata,
                    PostPreview and MyUploads send people to /drafts for content_items
                    drafts, which the new page does not show; this is deliberate. */}
                <Route path="/drafts/posts" element={<Navigate to="/drafts" replace />} />
                <Route path="/upload/preview/:draftId" element={<ProtectedRoute><PostPreviewPage /></ProtectedRoute>} />
                <Route path="/publish/:contentItemId" element={<ProtectedRoute><PublishMetadata /></ProtectedRoute>} />
                <Route path="/feed" element={<KeepSearchRedirect to="/builds" />} />
                {/* UI-P45 — /connect, in the frame. Public: it reads nothing and asks nobody to sign in. */}
                <Route
                  path="/connect"
                  element={
                    <RouteBoundary>
                          <ConnectSitePage />
                        </RouteBoundary>
                  }
                />
                <Route
                  path="/notifications"
                  element={
                    <ProtectedRoute>
                      <RouteBoundary>
                            <ActivitySitePage />
                          </RouteBoundary>
                    </ProtectedRoute>
                  }
                />
                {/* UX-15 P2: Settings, signed in only. An unknown section shows the list (the page redirects). */}
                <Route path="/settings" element={<ProtectedRoute><RouteBoundary><SettingsPage /></RouteBoundary></ProtectedRoute>} />
                <Route path="/settings/:section" element={<ProtectedRoute><RouteBoundary><SettingsPage /></RouteBoundary></ProtectedRoute>} />
                <Route path="/messages" element={<ProtectedRoute><MessagesPage /></ProtectedRoute>} />
                <Route path="/messages/:threadId" element={<ProtectedRoute><MessagesPage /></ProtectedRoute>} />
                <Route path="/analytics" element={<RouteBoundary><ProtectedRoute><Analytics /></ProtectedRoute></RouteBoundary>} />
                {/* UX-11: the standalone bounty form (NS-P54 froze its submit) is gone. The address lands on the composer, where an ask
                    is made by marking a step still open (UX-08). A signed-out visitor meets the composer's own login redirect. */}
                <Route path="/bounty/new" element={<KeepSearchRedirect to="/compose/new" />} />
                {WideDemo && (
                  <Route
                    path="/dev/wide"
                    element={
                      
                        <WideDemo />
                      
                    }
                  />
                )}

                {/* ── BG-P15 — the gallery, the build page and the import page.

                    THESE THREE MOVED IN FROM OUTSIDE. Until this prompt they
                    were registered after this block, which meant no left rail,
                    no right rail, no wordmark and no mobile chrome: a reader
                    who arrived on one of them got a "← buildgallery" text link
                    standing in for the whole application, and the product read
                    as two websites. The move is exactly this — the same three
                    <Route> elements with the same lazy components and the same
                    Suspense boundaries, sitting inside <Route
                    element={<Layout />}> instead of after it.

                    THEY RENDER WIDE, and that is decided in
                    src/components/shell/wideRoutes.ts, not here. Three entries
                    in that table give them the 1600px frame and the per-route
                    right-rail answer — the rail on the build page, suppressed
                    on the other two. This file only decides that Layout wraps
                    them at all.

                    STILL LAZY, WHICH IS WHY THE SUSPENSE BOUNDARIES CAME WITH
                    THEM. Moving a route inside Layout changes who renders it,
                    not when its chunk is fetched: the three
                    `lazy(() => import(…))` calls at the top of this file are
                    untouched, so each page is still its own chunk and none of
                    them is in the initial bundle.

                    THE FALLBACKS LOST THEIR HARD-CODED #08080C. Outside the
                    frame, a full-viewport dark block was the page's own ground
                    arriving before the page. Inside it, that block would paint
                    over the frame and flash dark on Noon, so it is
                    `--bg` — the live theme's ground — and it fills the centre
                    column rather than the viewport, because the frame is
                    already on screen and only the page is still coming. ── */}
                <Route
                  path="/b2/:slug"
                  element={
                    <RouteBoundary>
                          <BuildSitePage />
                        </RouteBoundary>
                  }
                />
                {/* CA-13 P9 — two builds that share a root in the rebuild tree, compared step by step. */}
                <Route
                  path="/b2/:slug/compare/:otherSlug"
                  element={
                    <RouteBoundary>
                          <CompareSitePage />
                        </RouteBoundary>
                  }
                />
                {/* RC-P14 — every published rebuild in a build's family, beside
                    the build page it belongs to. Wide through /b2/*. UI-P31 —
                    in the site frame behind the flag: the family as a tree, and
                    what each rebuild changed. */}
                <Route
                  path="/b2/:slug/lineage"
                  element={
                    <RouteBoundary>
                          <LineageSitePage />
                        </RouteBoundary>
                  }
                />
                {/* SV-02: the Gallery is Builds. The old address redirects, keeping search and hash. */}
                <Route path="/gallery" element={<KeepSearchRedirect to="/builds" />} />
                <Route
                  path="/builds"
                  element={
                    <RouteBoundary>
                          <BuildsPage />
                        </RouteBoundary>
                  }
                />
                <Route path="/topics/:slug" element={<RouteBoundary><TopicPage /></RouteBoundary>} />
                {/* RC-P05 — the OpenBuilds board's address, so the navigation has
                    a destination before RC-P12 fills it. Lazy, with the
                    Gallery's fallback, inside its own RouteBoundary
                    (CONTRACT §2.6). */}
                <Route path="/bounties" element={<KeepSearchRedirect to="/openbuilds" />} />
                <Route path="/openbuilds" element={<RouteBoundary><OpenBuildsPage /></RouteBoundary>} />
                <Route path="/openbuilds/posts/:id" element={<TopicRedirect />} />
                <Route path="/openbuilds/topics/:id" element={<RouteBoundary><PostPage /></RouteBoundary>} />
                <Route path="/openbuilds/requests" element={<KeepSearchRedirect to="/openbuilds" />} />
                <Route path="/openbuilds/spaces/:slug" element={<RouteBoundary><SpacePage /></RouteBoundary>} />
                {SOLVERS_ADDRESSES.map((address) => (
                  <Route key={address} path={address} element={<KeepSearchRedirect to={SOLVERS_LANDING} />} />
                ))}
                <Route path="/bounties/:bountyId/solve" element={<KeepSearchRedirect to="/openbuilds" />} />
                <Route path="/openbuilds/:bountyId/solve" element={<KeepSearchRedirect to="/openbuilds" />} />
                {/* UX-11: converting a post is authoring, and the composer has its own window for it (ConvertWindow). The old address lands
                    on Drafts. It sits inside Layout because the redirect draws Drafts' placeholder, which needs the frame. */}
                <Route path="/convert/:contentItemId" element={<KeepSearchRedirect to="/drafts" />} />
                <Route path="/import" element={<ImportPage />} />
                {/* UI-P47: the composer. /compose/new and /compose/:buildId are children of ONE route on purpose: the first
                    change makes the draft and replaces the URL, and React keeps the page (and the cursor in its field)
                    across that, which two sibling routes would not (each remounts). The parent reads the params the children
                    match. ComposeRoute renders the new composer, or the legacy `Compose` untouched, with its own chrome, for
                    a rebuild or a `from` parameter. SV-04 P4: inside Layout, so the composer shares the one frame. */}
                <Route path="/compose" element={<ComposeRoute legacy={legacyCompose} />}>
                  <Route path="new" element={null} />
                  <Route path=":buildId" element={null} />
                </Route>
                {/* UI-P31: /rebuild/:slug is a page in the site frame (the family, what changed, readiness), not a door.
                    SV-04: inside Layout, so it shares the one frame, rather than drawing a SiteFrame of its own. */}
                <Route
                  path="/rebuild/:slug"
                  element={
                    <RouteBoundary>
                          <RebuildSitePage />
                        </RouteBoundary>
                  }
                />
                {/* UX-12 P5: inside Layout, so a lost visitor gets the header, search and footer. */}
                <Route path="*" element={<NotFound />} />
              </Route>
              {/* ── BG-P16 — the four authoring routes.

                  THEY STAY OUT HERE, ON PURPOSE. Unlike the three routes
                  BG-P15 moved in, these are not reading surfaces: an authoring
                  workspace drops navigation the way Figma and Docs do, because
                  a tray, a tree and an inspector cannot share a viewport with
                  two rails and a mobile bottom bar, and because a creator who
                  is building should not be offered somewhere else to go. What
                  BG-P16 fixed was not their position but the fact that leaving
                  the frame happened abruptly and looked like a different
                  product — they now share one WorkspaceBar, so the workspace
                  reads as the same product in a different mode.

                  THE FALLBACKS LOSE THEIR HARD-CODED #08080C, which is the
                  same correction BG-P15 made to the routes it moved. That void
                  is neither theme's ground: it was the workspace's own colour
                  arriving before the workspace, and now that the workspace is
                  `--bg` it would be a flash of black before a luminous grey
                  room on Noon. `--bg` is the live theme's ground, so the
                  fallback is the room the route is about to paint. ── */}
              {/* UI-P47: /compose/start is the old intake (paste a transcript, a repo) as it always was. The composer
                  itself moved inside Layout (SV-04 P4). */}
              <Route path="/compose/start" element={<ComposeNew />} />
              {/* ── EX-P03 — /oauth/consent.

                  OUT HERE FOR A DIFFERENT REASON THAN THE FOUR ABOVE. They are
                  authoring workspaces that drop navigation because a tray, a
                  tree and an inspector cannot share a viewport with two rails.
                  This is a decision with two answers, arrived at mid-way through
                  somebody else's sign-in flow — a frame offering somewhere else
                  to go is an invitation to abandon an OAuth exchange that the
                  application which sent the visitor here is still waiting on.

                  It renders its own AuthShell, exactly as /login and /signup do
                  through Layout's auth passthrough. Registering it here rather
                  than adding a sixth prefix to that list keeps Layout untouched
                  and puts the route where its Suspense boundary already lives.

                  THE FALLBACK IS `--bg` AND FULL-VIEWPORT, matching the
                  authoring routes above: this page has no frame already on
                  screen to fill around, so the fallback is the whole room. ── */}
              <Route path="/oauth/consent" element={<OAuthConsent />} />
              {/* CN-04: outside the frame: it is drawn in somebody else's page. */}
              <Route path="/embed/b2/:slug" element={<EmbedPiece />} />
              {Kit && (
                <Route
                  path="/dev/kit"
                  element={
                    
                      <Kit />
                    
                  }
                />
              )}
              {KitComponents && (
                <Route
                  path="/dev/kit/components"
                  element={
                    
                      <KitComponents />
                    
                  }
                />
              )}
              {KitPhone && <Route path="/dev/kit/phone" element={<KitPhone />} />}
              {DevMapSandbox && <Route path="/dev/map-sandbox" element={<DevMapSandbox />} />}
              {MapVisualiserDemo && <Route path="/dev/map-visualiser" element={<MapVisualiserDemo />} />}
              {LogosBoard && <Route path="/dev/logos" element={<LogosBoard />} />}
              {KitPages && (
                <Route
                  path="/dev/kit/pages/:page"
                  element={
                    
                      <KitPages />
                    
                  }
                />
              )}
            </Routes>
            {/* D1: the sign-in dialog, over whatever page is on screen, when the address carries `?signin=<view>`. */}
            <NotEmbedded><SignInDialogHost /></NotEmbedded>
            {/* G13: a session the server has ended is noticed here, once, and the dialog above opens over the page. */}
            <NotEmbedded><SessionListener /></NotEmbedded>
            {AcceptTermsDialog ? <NotEmbedded><AcceptTermsDialog /></NotEmbedded> : null}
            </Suspense>
            </RepostProvider>
            </PageChangeProvider>
            </UploadPickerProvider>
            </ReblogComposeProvider>
            </ShareMenuProvider>
          </AuthProvider>
          </ThemeProvider>
        </BrowserRouter>
      </>
    </PersistQueryClientProvider>
    </div>
  </ErrorBoundary>
);

export default App;
