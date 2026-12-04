# CS-15: where the two open words are read

Change "Rebuild" or "Use this" and these are the places. Values are left as they are (README Decision 6).

## Use this

One constant: `USE_THIS_COPY` in `src/lib/build/useThis.ts` (`button` is the word; `use`, `twoLine` and the rest are sentences around it). Read by:

- `src/components/post/AttachedStep.tsx`
- `src/components/social/Comments.tsx`
- `src/lib/build/useThis.ts`
- `src/pages/dev/ConnectedUseThis.tsx`
- `src/pages/site/compose/useUseThis.tsx`
- `src/pages/site/compose/UseThisPanel.tsx`

Other strings that say the word and sit outside it (one line each to follow): `src/pages/site/compose/ReadFromBuild.tsx:96` ("Use this value", a different action, left), `src/components/brand/ColourPicker.tsx:77` ("Use this colour", a different action, left).

## Rebuild

**Difference from the prompt:** there is no single constant. The word is written out in each string below, so changing it is one line per row, not one line in all. Folding them into one `REBUILD_COPY`-style constant is a separate change (CS-16 can take it); `REBUILD_COPY` in `harnessMap.ts` is a different thing ("Rebuild in" a harness).

```
src/components/post/PostThread.tsx:87:  /** Replaces post 1's body (a rebuild's note and its "Rebuilt from" card stay with the first post). */
src/components/social/CommentWork.tsx:371:          <span style={{ ...labelType, color: t.text2 }}>Rebuild</span>
src/components/social/EngagementRow.tsx:280:    label: "Rebuild",
src/components/brand/RebuildCredit.tsx:50:const PREFIX = "Rebuilt from ";
src/components/shell/breadcrumbTrail.ts:74:    return [HOME, GALLERY, { label: title, href: `/b2/${rebuild.params.slug}` }, { label: "Rebuild" }];
src/components/shell/phoneBarRegistry.ts:24:  /** Replaces the back control's name ("Back to Rebuild source"). */
src/components/shell/WorkspaceBar.tsx:92:  rebuild: "REBUILD",
src/components/gallery/xFeed.ts:28:  /** "Rebuilt from": padding, radius, and its picture's radius. */
src/components/gallery/GalleryCard.tsx:493:      {count} {count === 1 ? "REBUILD" : "REBUILDS"}
src/components/vision/InnerTile.tsx:1:/* Synth 06: a card inside a panel (quoted builds, "Rebuilt from" boxes, attached work): Card fill, radius 12,
src/components/build/stepWindowKit.tsx:43:  rebuild: "Rebuild from here",
src/components/build/ForkControl.tsx:134:            ? "Rebuilding…"
src/components/build/ForkControl.tsx:136:              ? "Rebuild this"
src/components/build/Replay.tsx:655:                /* "Rebuild from here" is the same act as the header's primary,
src/components/build/Replay.tsx:664:              {forkPending ? "Rebuilding…" : "Rebuild from here"}
src/components/build/pieceMenuModel.ts:41:  rebuild: "Rebuild from here",
src/components/build/RunView.tsx:165:     outlined, never filled: the page's one filled action is "Rebuild this", and
src/components/analytics/BuildAnalytics.tsx:30:export const BUILD_TABLE_COLUMNS = ["Build", "Rebuilds", "Likes", "Saved"] as const;
src/content/legal/terms.ts:63:            "Rebuild it, which makes their own copy. It is shown as Rebuilt from you.",
src/content/legal/rules.ts:40:      heading: "Rebuilds",
src/lib/social/work.ts:54:  rebuildHere: "Rebuild from here",
src/lib/theme/type.ts:142:/** 15/20 Geist Serif 400. A build's name inside a "Rebuilt from" box, a compare
src/lib/settings/data.ts:11:  "Deleting your account removes your profile, your builds, drafts, posts, replies, comments, likes, follows, saves, collections and messages 
src/lib/reblog/media.ts:41:    "Reblogging has been replaced by Rebuild."
src/lib/build/harnessMap.ts:176:export const REBUILD_COPY = { label: "Rebuild in", notCarried: "Doesn't carry over", file: "NOT-CARRIED.md" } as const;
src/lib/build/galleryRanges.ts:8:  rebuilds: { column: "rebuild_count", cap: 20, name: "Rebuilds" },
src/lib/remix/flags.ts:55:    "Remixing has been replaced by Rebuild."
src/pages/site/builds/buildsModel.ts:192:  rangeSections(["rebuilds", "likes"], "Rebuilds and likes");
src/pages/site/builds/buildsModel.ts:562:export type ColumnGroup = "Identity" | "Classification" | "Rebuilds and likes" | "Structure" | "OpenBuilds";
src/pages/site/builds/buildsModel.ts:566:  ["Rebuilds and likes", ["rebuilds", "likes"]],
src/pages/site/builds/buildsModel.ts:699:export const LENS_LABEL: Record<GalleryLens, string> = { all: "All", rebuilt: "Rebuilt", unsolved: "Still open" };
src/pages/site/builds/BuildsTableView.tsx:76:  rebuilds: "Rebuilds",
src/pages/site/builds/BuildsTableView.tsx:584:const GROUP_ORDER = ["Identity", "Classification", "Rebuilds and likes", "Structure", "OpenBuilds"] as const;
src/pages/site/builds/BuildsFiltersView.tsx:36:export const FILTER_GROUPS = ["Classification", "Rebuilds and likes", "Structure", "OpenBuilds"] as const;
src/pages/site/activity/activityModel.ts:53:  { kind: "rebuilt", label: "Rebuilt" },
src/pages/site/activity/activityModel.ts:64:  rebuilt: "Rebuilt",
src/pages/site/activity/ActivityView.tsx:535:  { value: "rebuilds", label: "Rebuilds", kinds: ["rebuilt"] },
src/pages/site/library/LibraryView.tsx:322:const CHANGE_WORD: Record<ChangeTag, string> = { EDITED: "Edited", REMOVED: "Removed", REBUILD: "Rebuilt" };
src/pages/site/library/libraryModel.ts:107:export type ChangeTag = "EDITED" | "REMOVED" | "REBUILD";
src/pages/site/library/libraryModel.ts:302:          return { id: event.id, tag: "REBUILD", item: event.buildTitle, detail: `rebuilt by ${handleOf(event.rebuilder)}`, age
src/pages/site/library/libraryModel.ts:315:  if (count("REBUILD")) parts.push({ text: `${count("REBUILD")} rebuilt` });
src/pages/site/profile/profileFeedModel.ts:168:  if (figures.rebuiltFrom > 0) lines.push({ key: "rebuilt", text: `Rebuilt from here ${plural(figures.rebuiltFrom, "time")}
src/pages/site/compose/SetupPromptWindow.tsx:2:   action as the menu's. "Rebuild in" (hidden for a vendor-hosted agent) lists the harnesses whose documentation was read
src/pages/site/home/homeModel.ts:31:  { value: "rebuilds", label: "Rebuilds" },
src/pages/site/home/RebuildPost.tsx:2:   centre column). The rebuilder's author row, their note at the post text size, then "Rebuilt from" as a Card: the label in 13
src/pages/site/build/BuildPage.tsx:15:                      with its scrubber and "Rebuild from here", the run sequence
src/pages/site/build/BuildPage.tsx:854:      { key: "rebuilds", heading: "Rebuilds of this", builds: data.rebuilds },
src/pages/site/build/buildModel.ts:60:  { value: "rebuilds", label: "Rebuilds" },
src/pages/site/build/buildModel.ts:79:    ...(hasRebuilds ? [{ value: "rebuilds" as const, label: "Rebuilds" }] : []),
src/pages/site/build/buildModel.ts:169:  /** SV-28 P8: with a harness, the setup in that harness's layout ("Rebuild in"). */
src/pages/site/build/RebuildsBody.tsx:1:/* UI-P30 — "Rebuilds", inside the part viewer.
src/pages/site/build/RebuildsBody.tsx:108:    <section data-testid="build-rebuilds" aria-label="Rebuilds" style={{ display: "flex", flexDirection: "column", gap: 8, fontF
src/pages/site/build/RebuildsBody.tsx:110:        <h2 style={{ flex: 1, minWidth: 0, margin: 0, fontSize: 20, fontWeight: 600, lineHeight: "24px", letterSpacing: "-0.01em
src/pages/site/build/RebuildsBody.tsx:122:        <ul aria-label="Rebuilds of this build" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirectio
src/pages/site/build/RebuildsBody.tsx:142:    <section data-testid="build-rebuilds" aria-label="Rebuilds" style={{ display: "flex", flexDirection: "column", gap: 7 }}>
src/pages/site/build/RebuildsBody.tsx:151:          aria-label="Rebuilds of this build"
src/pages/site/build/BuildLower.tsx:6:     where next    "Rebuilds of this" and "More from <maker>", each a panel with its heading as a fact and three build cards
src/pages/site/build/ReplayBody.tsx:5:   step; a dot over every step somebody rebuilt from; "Rebuild from here"; what
src/pages/site/build/ReplayBody.tsx:419:            {forkPending ? "Rebuilding…" : "Rebuild from here"}
src/pages/site/build/ReplayBody.tsx:594:            {forkPending ? "Rebuilding…" : "Rebuild from here"}
src/pages/site/build/PhoneBuild.tsx:9:                  credit line ("Rebuilt from <source in Geist Serif> by @maker" 13 Text 3)
src/pages/site/build/PhoneBuild.tsx:173:/** The Download sheet: the build, the setup as a folder, then "Rebuild in" and one row per harness. Each does what the desktop me
src/pages/site/build/BuildView.tsx:541:  rebuildIn: "Rebuild in",
src/pages/site/build/BuildView.tsx:606:      <DockItem label="Rebuild" first phone={phone} height={height} onClick={actions.onRebuild} testId="build-rebuild" primary />
src/pages/site/rebuild/ReadinessPanel.tsx:5:   carry" (13 Text 3) and the credit line, "Rebuilt from <source in Geist Serif> by @maker" (15): part of the record, with no
src/pages/site/rebuild/RebuildPage.tsx:145:  if (authLoading) return <RebuildViewSkeleton title="Rebuild" label="Checking your session" />;
src/pages/site/rebuild/RebuildPage.tsx:148:    return <RebuildViewSkeleton title="Rebuild" label="Checking your session" />;
src/pages/site/rebuild/RebuildPage.tsx:159:    return <RebuildViewState title="Rebuild" read={sourceHeader} thing="this build" region="The rebuild" missing={([row]) => ro
src/pages/site/rebuild/RebuildPage.tsx:170:    return <RebuildViewState title="Rebuild" read={startError ? readOf("error", undefined, retryDraft, startError) : draftHeade
src/pages/site/rebuild/RebuildPage.tsx:176:    return <RebuildViewSkeleton title="Rebuild" label={source ? `Setting up your rebuild of ${source.title}` : "Loading the reb
src/pages/site/rebuild/rebuildModel.ts:441:/** "Rebuilding Invoice triage agent by @maya." */
src/pages/site/openbuilds/PostReplies.tsx:219:              <LinkText to={reply.build.rebuildTo}>Rebuild</LinkText>
src/pages/site/openbuilds/postModel.ts:241:      /** "Rebuilt from @maya", or "new build". */
src/pages/site/openbuilds/postModel.ts:283:    const origin = facts?.parentBuildId ? (facts.sourceHandle ? `Rebuilt from @${facts.sourceHandle}` : "Rebuilt") : "new build
src/pages/site/openbuilds/PostWall.tsx:62:        {card.kind === "published" ? <PostControl to={card.rebuildTo}>Rebuild</PostControl> : null}
src/pages/site/openbuilds/PostView.tsx:55:  /** "@maya · Rebuilt from @sam", 13 Text 3. */
```
