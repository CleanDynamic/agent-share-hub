# Interactions hand-off, after the BP series

Written by BP-08 for the series that decides what a like, a comment count and a save are for across the site. It brings table 2 of `design/audits/bp/inventory.md` up to date, says what the build page does now that it has no Like and no Comment, and lists the questions that series must answer. No code changes here.

## 1. Where the rows are drawn today

Two components draw the row. `EngagementRow` (`src/components/social/EngagementRow.tsx`) acts on a build. `TopicEngagementRow`, in the same file, acts on an OpenBuilds post ("topic" in the code). The reblog feed has its own row, also called `EngagementRow`, inside `src/components/reblog/ReblogFeedCard.tsx`.

BP-08 removed the row's `variant="page"` branch. Nothing has drawn it since BP-01 took the row off the build page. `variant` now takes only `"card"`, and the row has no Share action, no `compact` size, and no "scroll to the comments" behaviour.

| Where it is drawn | File | Row and props | Actions, in order | What each count reads |
| --- | --- | --- | --- | --- |
| Home feed, a build post (desktop and phone) | `components/gallery/FeedPost.tsx`, from `home/HomeView.tsx` and `home/PhoneHome.tsx` | `EngagementRow variant="card" withRebuild`, `phoneFeed` on a phone, `x` at X's proportions | Comment, Rebuild, Like, Save | Comment: `builds.comment_count`, kept by trigger, hidden comments left out. Rebuild: `builds.rebuild_count`. Like: `builds.like_count`, kept by trigger. Save: no count |
| Home feed, a rebuild post | `pages/site/home/RebuildPost.tsx` | `EngagementRow variant="card" withRebuild x` | Comment, Rebuild, Like, Save | As above, for the rebuild |
| Profile, a build | `FeedPost` from `profile/ProfileFeed.tsx` and `profile/ProfilePhone.tsx` (`profileEntries.ts` passes `engagement`) | As Home | Comment, Rebuild, Like, Save | As above |
| Gallery card | `components/gallery/GalleryCard.tsx` | `EngagementRow variant="card"`, only when its caller passes `engagement` | Like, Comment, Save | As above. Today no caller in `src/pages/site` passes `engagement` to a `GalleryCard`. The Builds page, Library, the composer's preview and the build page's rebuild cards draw no row. Table 2 listed Builds, Profile and Library, but Profile draws `FeedPost`, not `GalleryCard` |
| An OpenBuilds post that carries a build (feed, space, post page) | `components/post/PostCard.tsx`, from `openbuilds/OpenBuildsFeedView.tsx`, `SpacePage.tsx`, `PostView.tsx`, `PostPage.tsx` | `EngagementRow variant="card"`, `phoneFeed` on a phone; not on a topic and not when `compact` | Like, Comment, Save | The carried build's counts, as above |
| Home feed, an OpenBuilds post (a topic) | `PostCard` with `topic`, from `home/HomeView.tsx` and `home/PhoneHome.tsx` | `TopicEngagementRow` | Like, Reply, and Save where offered | Like: `openbuild_posts.like_count`. Reply: `openbuild_posts.reply_count`. Save: no count |
| Reblog detail | `components/reblog/ReblogFeedCard.tsx`, from `pages/ReblogDetail.tsx` via `FeedReblogAdapter` | The reblog's own row | Like, Comment, Reblog, Bookmark, Share | The reblog's own counts. Composing a reblog is off (`REBLOG_COMPOSE_ENABLED = false`) |
| Build page | none | none since BP-01 | Save and Share are pills of the head; Like and Comment are gone | Save: no count. The comments section heads itself with its count ("14 comments") |

Save, its "Saved." toast with Add to a collection, and Share (the share sheet, or the copied `https://openbuilds.ai/b2/<slug>` link) are written once in `useSaveAndShare` (`src/components/social/useSaveAndShare.ts`). The row's Save and the build page's Save and Share pills all go through it. Like is still written inside `EngagementRow`. `builds.save_count` exists (`20261001180000_rc_build_social.sql`) but nothing on screen shows it.

## 2. The build page without Like and Comment

- **The head** (BP-01, README Decision 6): Rebuild (the main pill), Copy, Download, Save and Share; then Lineage, only when the build is a rebuild or has a rebuild; then Compare with the original on a rebuild. On a phone, Rebuild is full width and the rest share one row.
- **Comments** are the section at the foot of the page, headed by their count. Nothing in the head points at them. The one way in from elsewhere is a card's Comment, which goes to the build's comments address (`pieceAddress(slug, { kind: "comments" })`).
- **Like** is not on the build page. A reader can like a build only from a card (Home, Profile, an OpenBuilds post that carries it). The build page shows no like count anywhere.
- **Counts** on the build page: comments (the section's heading) and rebuilds (the Rebuilds panel). No like or save count.

## 3. Questions the interactions series must answer

1. **What is a like for?** Is it a bookmark, applause, a ranking signal, or a way to say "this worked for me"? CONNECTIVITY section 3 says "Like, Follow: as everywhere else", and section 3's "Words that are out" forbids anything that reads as proof that a build works. Should a like be allowed to mean "it worked"?
2. **What can be liked?** Today: builds (on cards), OpenBuilds posts (topics) and reblogs. Not replies, comments, pieces (a step, a session, a part), profiles or Activity rows. Which of these should take a like, and should a like on a piece add up to the build?
3. **Where does a build's Like live, if it comes back to the build page?** In the head with the other actions, at the foot by the comments, or nowhere?
4. **Who sees counts?** Today every reader sees like and comment counts on cards, above zero only (section 8). Should a builder see who liked, and should anyone else? Should a like count show on the build page at all?
5. **How do Activity and notifications use them?** CONNECTIVITY section 9 lists what notifies. Does a like notify the builder? Is it grouped ("12 people liked …")? Does a save notify anyone? Today a save is the saver's alone (SV-17).
6. **How do Save and Share relate to Like?** Save is private and goes to the Library; Share is the share sheet or the link. Should Save show a count to anyone (`builds.save_count` exists but is unused)? Should Share be on cards too, as it was on the old page row?
7. **Comment, on a card.** Today it goes to the build's comments. Should it open the comment box at once (the old page row focused it), or only take the reader there?
8. **Ranking.** Do likes, saves or rebuilds order anything (Builds, Home "everyone", search)? Rebuilds are evidence and stay off the row (the plaque's); likes are not used for ranking today.
9. **The reblog row.** Its words (Reblog, Bookmark) are not in CONNECTIVITY's terms. Keep it, fold it into `EngagementRow`, or retire it?
10. **One row or two.** `EngagementRow` and `TopicEngagementRow` share a look but not their writes. Should a post's Like and a build's Like be one hook, as Save and Share now are?
