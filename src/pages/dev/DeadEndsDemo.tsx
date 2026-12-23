/* CN-12: the places that used to end, each as the page draws it: `/dev/kit/pages/dead-ends?place=…`. DEV ONLY.

   `gone` a removed step's link · `compare` Compare's steps · `notfound` the 404 · `posted` the composer's line once a build is posted ·
   `empty` a build with no comments · `variables` a step whose rebuilds filled its variable in, `&copied=1` just after Copy ·
   `row` Notifications' row for an edited step · `email` the weekly email's switch. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

import { JustCopiedProvider, useSayCopied } from "@/components/build/justCopied";
import { StepReachProvider } from "@/components/build/StepReach";
import { StepWindowKitProvider, type StepWindowKit } from "@/components/build/stepWindowKit";
import { Comments } from "@/components/social/Comments";
import { connectedMaking, connectedTree } from "@/dev/fixtures/connected";
import { connectedReach } from "@/dev/fixtures/connectedReach";
import { COMMENTS_KEY } from "@/hooks/useBuildComments";
import { differenceSentence, matchSteps, totalsOf, totalsRows, type CompareSide } from "@/lib/build/compare";
import type { Step } from "@/lib/build/graph";
import type { StepCopy } from "@/lib/build/goneStep";
import { buildCounts, readerBuilt, readerMap, readerSteps, whatYouNeed } from "@/lib/build/readerSteps";
import type { StepRebuild } from "@/lib/build/stepRebuilds";
import { sessionNumbersOf } from "@/lib/build/placement";
import { setupItemViews } from "@/lib/build/setupWindow";
import type { BuildStepsView } from "@/pages/site/build/buildModel";
import { snapshotOfNode } from "@/lib/build/useThis";
import type { Notification } from "@/lib/notifications/types";
import { parsePreferences } from "@/lib/settings/notificationPrefs";
import { t } from "@/lib/theme/tokens";
import { ActivityView } from "@/pages/site/activity/ActivityView";
import { activityRowOf } from "@/pages/site/activity/activityModel";
import { AddressGone } from "@/pages/site/build/AddressGone";
import { StepsList } from "@/pages/site/build/BuildSteps";
import { CompareView } from "@/pages/site/compare/CompareView";
import { PostedLine } from "@/pages/site/compose/PostedLine";
import { NotFoundView } from "@/pages/site/notfound/NotFoundView";
import { NotificationsView } from "@/pages/site/settings/NotificationsView";

import { activityFixture } from "@/dev/fixtures/activity";

import type { DesignPageProps } from "./KitPages";

const none = () => undefined;
const step3 = connectedTree.find((node) => node.id === "b3") ?? connectedTree[0];

function Gone({ phone }: { phone: boolean }) {
  const copy: StepCopy = { slug: "bakery-homepage-lee", title: "Loaf homepage", nodeId: "n3", snapshot: snapshotOfNode(step3) };
  return <AddressGone kind="node" phone={phone} step={{ nearest: { place: "Step 2", to: "/b2/bakery-homepage#node-b2" }, copies: [copy, { ...copy, slug: "crumb-two", title: "Crumb, plain CSS" }] }} />;
}

const line = (id: string, kind: Step["kind"], title: string): Step =>
  ({ id, kind, number: id, title, defaultTitle: title, text: "", words: 0, model: "Opus 5.5", sessionId: null, tool: "claude-code", runs: null, uses: [], children: [] }) as unknown as Step;

function Compare() {
  const a: CompareSide = { title: "Bakery homepage", steps: [line("1", "prompt", "Write the brief"), line("2", "prompt", "Build the homepage")], groups: [], models: ["Opus 5.5"] };
  const b: CompareSide = { title: "Loaf homepage", steps: [line("1", "prompt", "Write the brief"), line("2", "prompt", "Build it in plain CSS"), line("3", "prompt", "Deploy to Netlify")], groups: [], models: ["Opus 5.5"] };
  const [ta, tb] = [totalsOf(a), totalsOf(b)];
  return <CompareView a={{ title: a.title, to: "/b2/a", buildId: "a" }} b={{ title: b.title, to: "/b2/b", buildId: "b" }} rows={matchSteps(a.steps, b.steps)} totals={totalsRows(ta, tb)} sentence={differenceSentence(tb, ta)} onUse={(side, row) => (side === "b" && row.a && row.b ? none : null)} />;
}

function Empty() {
  return <Comments build={{ id: "empty", slug: "bakery-homepage" }} pieces={null} request={null} elsewhere={[{ words: "2 posts", to: "#posts" }, { words: "3 rebuilds", to: "#rebuilds" }]} />;
}

/** Say the step was copied, once, as a press of Copy does. */
function CopiedOnce({ id }: { id: string }) {
  const say = useSayCopied();
  useEffect(() => say(id), [say, id]);
  return null;
}

function Variables({ phone, copied }: { phone: boolean; copied: boolean }) {
  const view = useMemo(() => {
    const map = readerMap(connectedTree, connectedMaking, new Map());
    const steps = readerSteps(connectedTree, connectedMaking, new Map());
    return { steps, built: readerBuilt(connectedTree, connectedMaking, new Map()), setup: {}, setupItems: setupItemViews(connectedTree, sessionNumbersOf(connectedTree, connectedMaking)), results: [], need: whatYouNeed(steps, connectedTree, connectedMaking, new Map()), counts: buildCounts(steps), map, groups: map.groups, making: connectedMaking, mapAvailable: true, onCopy: async () => true, resolveMedia: () => undefined, otherBody: () => null, focus: { id: "b2", n: 1 } } as unknown as BuildStepsView;
  }, []);
  const held = connectedTree.find((node) => /\{bakery name\}/.test(String((node.payload as { text?: unknown } | null)?.text ?? "")));
  const reach = useMemo(() => {
    const was = String((held?.payload as { text?: string } | undefined)?.text ?? "");
    const rebuilds = ["Crumb", "Loaf"].map((name) => {
      const text = was.replace("{bakery name}", name);
      return { buildId: name, slug: name.toLowerCase(), title: name, handle: "ana", at: "2026-12-04T10:00:00Z", nodeId: name, number: "2", snapshot: snapshotOfNode({ ...held, payload: { ...(held?.payload as object), text } } as never), marked: { text, changes: [] }, change: null };
    });
    return { ...connectedReach([]), posts: new Map(), unseen: new Map(), rebuilds: new Map([[held?.id ?? "", rebuilds as unknown as StepRebuild[]]]) };
  }, [held]);
  const kit = useMemo(() => ({ buildId: "b", builder: false, onComment: none, onSuggest: none, onRebuild: none, onShareOutput: none }) as StepWindowKit, []);
  return (
    <StepWindowKitProvider kit={kit}>
      <JustCopiedProvider>
        {copied && held ? <CopiedOnce id={held.id} /> : null}
        <StepReachProvider value={reach}>
          <StepsList view={view} phone={phone} announce={none} />
        </StepReachProvider>
      </JustCopiedProvider>
    </StepWindowKitProvider>
  );
}

function Row() {
  const base = { recipient_id: "me", actor_id: "ana", actor: { id: "ana", username: "ana", display_name: "Ana", avatar_url: null }, target_type: "build_comment", target_id: "k1", build: { id: "b", slug: "bakery-homepage", title: "Bakery homepage", cover_path: null }, metadata: { build_id: "b", node_id: "b4", why: "commented" }, step: "4 · Build the homepage", is_read: false };
  const rows = [
    { ...base, id: "1", kind: "step_edited", body: "edited a step after using your suggestion", created_at: "2026-12-05T10:00:00Z" },
    { ...base, id: "2", kind: "suggestion_used", body: "used your suggestion", created_at: "2026-12-04T10:00:00Z", is_read: true },
  ].map((row) => activityRowOf(row as unknown as Notification, null));
  const sample = activityFixture("populated");
  return <ActivityView fit="board" {...sample} list={{ ...sample.list, groups: [{ day: sample.list.groups[0].day, rows }] }} />;
}

export default function DeadEndsDemo({ viewport }: DesignPageProps) {
  const [params] = useSearchParams();
  const phone = viewport === "mobile";
  const place = params.get("place") ?? "gone";
  const client = useMemo(() => {
    const made = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnMount: false } } });
    made.setQueryData([COMMENTS_KEY, "empty"], { pages: [{ rows: [], comments: [], nextAfter: null }], pageParams: [undefined] });
    return made;
  }, []);
  const drawn = {
    gone: <Gone phone={phone} />,
    compare: <Compare />,
    notfound: <NotFoundView path="/b2/invoice-reader-app" onHome={none} onSearch={none} />,
    posted: <PostedLine slug="loaf-homepage" told="maya" />,
    empty: <Empty />,
    variables: <Variables phone={phone} copied={params.get("copied") === "1"} />,
    row: <Row />,
    email: <NotificationsView prefs={parsePreferences({})} onToggle={none} email />,
  }[place];
  return (
    <QueryClientProvider client={client}>
      <div data-testid="dead-end" style={{ boxSizing: "border-box", padding: phone ? 16 : 24, maxWidth: place === "compare" || place === "row" ? "none" : 860, color: t.text, minWidth: 0 }}>{drawn}</div>
    </QueryClientProvider>
  );
}
