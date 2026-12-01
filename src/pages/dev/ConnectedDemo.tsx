/* CS-00 — /dev/kit/pages/connected?shot=list|post|prompt|editor|part|notepad&open=<id>&theme=noon|dusk.

   The bakery build (`src/dev/fixtures/connected.ts`) drawn with the real components, one state per `?shot=`, for the CS
   series to show its work on. Each later prompt adds its state here and screenshots it into its pull request.

   - `list`: `BuildList` read-only (the no-op handlers `StepTile.tsx` passes), with its parts, sessions and colours.
   - `post`: `PostThread` in `PostRefsProvider`, page mode.
   - `prompt`: `FullPromptWindow` in reader mode for `?open=<id>` (default b4).
   - `editor`: `FullPromptWindow` in maker mode for `?open=<id>` (default b4).
   - `part`: `PartWindow` for `?open=<to>` (default Session 4).
   - `notepad`: `Notepad` read-only with the homepage prompt's response.

   `?w=<px>` sets the List's or the post's width; `?select=<id>` the selected tile (default b4).

   DEV ONLY: registered in `KitPages.tsx`, which App.tsx mounts behind `import.meta.env.DEV`. */

import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";

import { Notepad } from "@/components/brand/Notepad";
import { FullPromptWindow } from "@/components/build/FullPromptWindow";
import { PartRegistryProvider, type PartRegistry } from "@/components/build/partNav";
import { PartWindow } from "@/components/build/PartWindow";
import { MediaViewerProvider } from "@/components/post/media/MediaViewer";
import { PostThread } from "@/components/post/PostThread";
import { PostRefsProvider } from "@/components/post/RefLinks";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { CONNECTED_MEDIA_BY_ID, CONNECTED_NAMES, CONNECTED_RESPONSE, CONNECTED_SRC, connectedBuild } from "@/dev/fixtures/connected";
import { useDesignTheme } from "@/dev/useDesignTheme";
import { groupKey } from "@/lib/build/graph";
import { refGroups, refLookup } from "@/lib/build/postRefs";
import { splitThread } from "@/lib/build/thread";
import { t } from "@/lib/theme/tokens";
import { BuildList, type BuildListProps } from "@/pages/site/compose/BuildList";
import { dividers, type ListResult } from "@/pages/site/compose/buildListModel";
import { GroupLabelsProvider } from "@/pages/site/compose/groupLabels";
import { listPartsOf } from "@/pages/site/compose/partsModel";

import type { DesignPageProps } from "./KitPages";

type ConnectedShot = "list" | "post" | "prompt" | "editor" | "part" | "notepad";
const CONNECTED_SHOTS: readonly ConnectedShot[] = ["list", "post", "prompt", "editor", "part", "notepad"];

const none = () => undefined;
const no = async () => false;

/** The build's one Result, as the List's foot draws it. */
const RESULTS: ListResult[] = [
  {
    id: "r1",
    title: "crumb-bakery.vercel.app",
    holds: "a link",
    facts: { link: { url: "https://crumb-bakery.vercel.app/", site: "crumb-bakery.vercel.app", path: "", host: "crumb-bakery.vercel.app" }, mediaIds: [], file: null, model: null },
    from: "9",
  } as ListResult,
];

export default function ConnectedDemo(_: DesignPageProps) {
  const [params] = useSearchParams();
  const asked = params.get("shot") as ConnectedShot | null;
  const shot: ConnectedShot = asked && CONNECTED_SHOTS.includes(asked) ? asked : "list";
  const open = params.get("open");
  const width = params.get("w") ? Number(params.get("w")) : null;
  const theme = useDesignTheme();
  const phone = useIsPhone();

  const build = useMemo(() => connectedBuild(), []);
  const { steps, groups, making, post } = build;
  const registry = useMemo<PartRegistry>(() => new Map(), []);
  const parts = useMemo(() => listPartsOf(making, groups, theme), [making, groups, theme]);
  const refs = useMemo(() => ({ lookup: refLookup(refGroups({ steps, groups, making })), onGo: none }), [steps, groups, making]);
  const posts = useMemo(() => splitThread(post), [post]);

  const page = (children: React.ReactNode) => (
    <div data-testid="connected-shot" data-shot={shot} style={{ background: t.surface, minHeight: "100vh", padding: phone ? "16px 14px" : "32px 24px", boxSizing: "border-box" }}>
      <div id="shot" style={{ width: width ?? (phone ? "100%" : 876), maxWidth: "100%", margin: "0 auto", boxSizing: "border-box" }}>
        {children}
      </div>
    </div>
  );

  if (shot === "post") {
    return page(
      <MediaViewerProvider>
        <PostRefsProvider value={refs}>
          <PostThread posts={posts} mediaById={CONNECTED_MEDIA_BY_ID} srcByPath={CONNECTED_SRC} mode="page" phone={phone} />
        </PostRefsProvider>
      </MediaViewerProvider>,
    );
  }

  if (shot === "list") {
    const props: BuildListProps = {
      phone,
      steps,
      groups,
      dividers: dividers(steps, groups, {}, {}),
      names: CONNECTED_NAMES,
      suggestions: [],
      intoResult: new Set<string>(),
      results: RESULTS,
      selectedId: params.get("select") ?? "b4",
      parts: parts ? { parts: parts.list, withAbove: parts.withAbove } : undefined,
      onSelect: none,
      onRename: none,
      onMove: none,
      onRemove: none,
      onAccept: none,
      onDismiss: none,
      onAddPrompt: no,
      onAddAgentPrompt: no,
      onAddAgentTo: none,
    } as BuildListProps;
    return page(
      <PartRegistryProvider registry={registry}>
        <GroupLabelsProvider making={making}>
          <BuildList {...props} />
        </GroupLabelsProvider>
      </PartRegistryProvider>,
    );
  }

  if (shot === "notepad") {
    return <Notepad open onClose={none} field="Response" title="What it built" value={CONNECTED_RESPONSE} context="Prompt · Build the homepage" />;
  }

  if (shot === "editor") {
    return <FullPromptWindow steps={steps} groups={groups} names={CONNECTED_NAMES} openId={open ?? "b4"} mode="maker" onTitle={none} onReply={none} onExtras={none} onText={none} onClose={none} onNavigate={none} />;
  }

  if (shot === "prompt") {
    return <FullPromptWindow steps={steps} groups={groups} names={CONNECTED_NAMES} openId={open ?? "b4"} mode="reader" onClose={none} onNavigate={none} />;
  }

  return (
    <PartRegistryProvider registry={registry}>
      <PartWindow steps={steps} groups={groups} names={CONNECTED_NAMES} open={open ?? `session:${groupKey(groups[3])}`} onClose={none} onGo={none} audience="reader" />
    </PartRegistryProvider>
  );
}
