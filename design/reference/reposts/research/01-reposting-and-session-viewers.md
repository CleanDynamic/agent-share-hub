# OpenBuilds reposting and session viewers

A complete product design and implementation specification.

Research checked: 24 December 2026.

This document consolidates the full report into its sixteen requested sections. Repeated layouts use consistent rendering, but all nesting cases, destinations, action-ownership rules, composer states, and implementation decisions are retained. OpenBuilds behavior is a recommendation unless explicitly identified as the supplied product baseline. External platform claims are source-linked; historical evidence and uncertainty are identified.

## Contents

1. [The answer on one page](#1-the-answer-on-one-page)
2. [How others do it](#2-how-others-do-it)
3. [The words](#3-the-words)
4. [The full matrix](#4-the-full-matrix)
5. [Every nesting case](#5-every-nesting-case)
6. [The repost window](#6-the-repost-window)
7. [The viewers](#7-the-viewers)
8. [Whole sessions in the viewer](#8-whole-sessions-in-the-viewer)
9. [Feed rules](#9-feed-rules)
10. [Community, builder’s side and everywhere else](#10-community-builders-side-and-everywhere-else)
11. [Every state](#11-every-state)
12. [Storage and access](#12-storage-and-access)
13. [Build order](#13-build-order)
14. [What to leave out](#14-what-to-leave-out)
15. [Questions only the owner can answer](#15-questions-only-the-owner-can-answer)
16. [Sources](#16-sources)

## 1. The answer on one page

### The model

OpenBuilds should have one Repost action with two outcomes:

- **Repost:** distribute an existing thing without creating another piece of authored content.
- Repost with words: publish your words attached to an existing thing; your words have their own address, likes and saves, but replies stay in the source’s conversation.

Use “Repost with words,” not “Quote,” “Quote post,” “Restack” or “Reblog.” Keep “Quote” exclusively for putting an excerpt into a comment.

A repost passes work on. A rebuild makes a new version. Sharing sends a link outside OpenBuilds. Saving puts something in your Library.

### The nesting rule

Plain reposts always resolve to the thing being passed on, never to another plain repost. A repost with words preserves its immediate source and a direct link to the original; cards show the current author’s words, at most one earlier author’s words, and one full-width original tile. Further commentary folds into “earlier posts,” while the original creator and original tile remain visible and directly openable.

That is a display limit, not a limit on the stored chain. If Kit quotes Ana, who quoted Tom, the folded count is “1 earlier post”: Tom. Maya’s original work is not included in that count.

### The five decisions that matter most

| Decision | Finished answer | Why it suits builds |
|---|---|---|
| Separate passing on from making your own version | Put Repost in the feed action row; move Rebuild into the card menu. Keep a labeled Rebuild button on build pages and appropriate viewer actions. | Sharing a useful step is a lightweight feed action. Beginning a derivative build is a larger commitment and must not use the same two-arrow metaphor. |
| Show the exact target before publishing | Repost opens the composer immediately. Empty text produces a plain repost; text produces a repost with words. | A step, session and build are materially different targets. The preview is more useful here than an instant plain-repost option. |
| Keep the original readable through every chain | Never indent a step tile recursively. Render one full-width original tile below a shallow commentary stack. | A 390 px phone cannot accommodate code or prompts inside successively narrower cards. |
| Keep discussion attached to its source | Every repost inherits the original conversation. Replies to someone’s words are anchored replies within that conversation, not a separate comment database. | Help, corrections and suggestions remain discoverable where the work lives. |
| Make session reading a real reading mode | Session mode scrolls vertically; it never uses vertical swipes for next or close. Next session and Close are explicit controls. | Reading an 80-step session must not risk skipping to another item or dismissing the viewer. |

### The first card and its destination

```text
390 px · Following · plain repost

┌──────────────────────────────────────┐
│ Tom Okafor reposted · 12 min          │
│                                      │
│ [avatar] Maya Chen                    │
│          @maya · 16 Dec               │
│                                      │
│ I replaced the hand-written config   │
│ checks with a typed schema.           │
│                                      │
│ Typed config for an open-source CLI   │
│ 9 sessions · 17 steps                 │
│                                      │
│ Comment   Repost   Like   Save    …   │
└──────────────────────────────────────┘

Card content → Maya’s build page
Tom’s name  → Tom’s profile
Actions     → Maya’s build
```

```text
600 px · Following · repost with words

┌──────────────────────────────────────────────────────────┐
│ [avatar] Tom Okafor                          @tom · 12 min │
│                                                          │
│ The migration step is the useful bit here. It keeps old   │
│ config files working without keeping two config systems. │
│                                                          │
│ Maya Chen · @maya                                        │
│ Typed config for an open-source CLI                       │
│ Step 5 · Prompt                                          │
│ Add the migration from v1 files                           │
│ Read the existing v1 configuration files and add a        │
│ migration into the new schema…                           │
│ Plan · src/config/migrate.ts · 3 commands                 │
│ Open step                                                │
│                                                          │
│ Comment        Repost        Like        Save          … │
└──────────────────────────────────────────────────────────┘

Tom’s words → Tom’s repost page
Step tile   → Maya’s step viewer
Build title → Maya’s build page
Outer Like / Save / Repost → Tom’s repost with words
Outer Comment → source conversation, anchored to Tom’s words
```

The step is the existing step tile, clipped through its existing compact presentation—not a second, repost-only design.

### Infrastructure decisions

1. Give all repostable objects a stable internal subject ID, including pictures, files, suggestions and individual write-up posts. Existing build/session/step anchors remain public addresses.
2. Store immediate source and original source separately. Do not recover the original by walking an arbitrary chain on every feed read.

### Boundary

The design can withdraw embedded content, enforce blocks and remove secrets from OpenBuilds-controlled snapshots and previews. It cannot retrieve screenshots, copied text, downloads or copies held by another service. The interface and terms must not promise otherwise.

## 2. How others do it

### Research scope and confidence

Research checked on 24 December 2026. “Documented” means supported by official documentation or an announcement. “Historical” establishes a past change, not every detail of today’s interface. “Not established” means the reviewed sources do not justify a definitive claim.

Official X help documents the user-facing repost model much better than exact current duplicate suppression, nested-quote rendering or timestamp treatment. Those gaps must not become guessed requirements.

### Comparison table

| Platform | What the evidence establishes | Controls, chains or reuse distinction | Lesson for OpenBuilds |
|---|---|---|---|
| X | The menu offers Repost and Repost as Quote. Plain reposts reference the source; quotes add authored commentary and optionally media. Users can repost their own posts. Undo leaves the original intact. [X publishing][x-how] | Plain reposts retain original author identity plus reposter attribution. Protected posts cannot be reposted. Reposts can be turned off per account. Detail exposes counts and lists. [X FAQ][x-faq] | Keep distribution separate from commentary; add exact-piece preview. |
| Threads | Meta documents follower-only reply and quote controls added in March 2025, building on earlier quote controls. [Meta][threads-meta] | Earlier rollout reporting describes everyone, followed profiles or nobody. “People I follow” differs from “my followers.” [Earlier rollout][threads-earlier] | Audience permission belongs to the source, not merely the composer. |
| Bluesky | Quote detachment and viewing quotes launched on 28 August 2024. Detachment is public protocol data. [Bluesky][bsky-detach] | September/October 2025 updates describe disabling quotes and continued detachment controls. [September][bsky-sept] [October][bsky-oct] | Offer targeted removal without pretending to delete another person’s words. |
| Mastodon | Quote authoring shipped in 4.5 on 6 November 2025. Authors can set defaults, change policies and revoke individual quotes. [Release][masto-release] | Anyone, Followers only and Just me are supported. Private visibility is not widened through another person’s quote. Existing quotes are not automatically revoked by a later block/policy change. [Docs][masto-user] | Separate future permission, existing authorization and visibility. Choose retroactive block behavior deliberately. |
| Tumblr | Historical September 2015 redesign replaced progressively indented blockquotes with flat attributed contributions. [Reporting][tumblr-tc] | Flattening improved width but chains could remain very long. Current deletion/edit behavior was not fully established. [Reporting][tumblr-verge] | Preserve who said what, flatten width and limit height. |
| Substack | Restacks can pass on a post or note unchanged or with words. Selected article text can become a restacked quote. [Help][substack-restack] | Web article discussion includes a Restacks view; publishers can hide an entry from that listing. [Help][substack-discussion] | Exact parts of long work are useful; source-side discussion discovery is useful too. |
| LinkedIn | Repost differs from Repost with your thoughts. Help explicitly documents a repost of a repost, with new commentary above previous commentary. [Help][linkedin] | Connected earlier commentary can be opened through the chain. Lists of reposters/commentary are documented. | Preserve intermediate words, but improve access to the original with a direct tile. |
| Reddit | Current help calls it “reposting, formerly crossposting.” Existing posts—and comments where allowed—can be shared into communities. [Help][reddit-repost] | Destination settings control acceptance; source identity is embedded while discussion belongs to destination. Some docs retain older wording. [Settings][reddit-settings] [Older wording][reddit-old] | Copy destination moderation, not fragmented conversations. |
| TikTok | Reposts distribute videos into friends’/community For You feeds, labeled with reposter photo and nickname; publication is immediate once tapped. [Help][tiktok-repost] | A friend’s repost offers another route to repost the same video. A general nested authored-quote system was not established. | Lightweight attribution works; immediate publication is less suitable for ambiguous work scopes. |
| SoundCloud | Reposts distribute tracks/playlists to profiles and followers. Help says one post/repost of a track appears in Following; a later eligible occurrence replaces an older one. [Help][soundcloud-repost] | Help also limits repeated top-of-feed pushes; users cannot repost their own tracks. [Sharing][soundcloud-share] | Deduplicate stable objects and prevent undo/repost bumping, but allow builders to reshare older work. |
| Pinterest | Images can be saved from websites as Pins, including from source URLs. [Help][pinterest] | Collection saving is not evidence of a universal feed-repost model. | Keep Save separate and private by default. |
| Are.na | Blocks can be files, URLs or text and connect to many channels. [Blocks][arena-blocks] [Connections][arena-connections] | Metadata and connected channels create a contextual trail. [Care][arena-care] | Redistribution is a relationship to a stable object, not another upload. |
| GitHub | A fork is a separate repository connected to upstream with its own settings/collaboration space. [Docs][github-forks] | Forking permits changes without modifying upstream. A true unchanged feed-repost was not established. [Docs][github-fork] | Rebuild means derivative work, not endorsement or distribution. |
| Figma Community | Duplication makes a new file without source comments, permissions/history or later source updates. [Help][figma-duplicate] | Figma Make separately supports Remix with different republication restrictions. [Help][figma-remix] | Draft/rebuild copying is not reposting. |
| CodePen | Forks receive a new URL and original credit; current docs flatten fork-of-fork lineage to the original. [Docs][codepen-new] | Newer search behavior differs from older documentation. [Older docs][codepen-old] | Keep both immediate contributor and original pointers. |
| Replit | Remix is an independent copy; it starts private and excludes deployments, domains and connector configurations. [Docs][replit] | Reuse, not established unchanged redistribution. | Copying should not silently publish or inherit secrets/configuration. |
| Hugging Face | Spaces can be duplicated; Collections can include others’ models, datasets, Spaces and papers. [Duplication][hf-spaces] [Collections][hf-collections] | Duplication and curation differ; a universal unchanged repost was not established. | Keep curation, copying and redistribution distinct. |
| Observable | Forking makes an independent notebook; collections organize notebooks; suggestions can return changes. [Forking][observable-fork] [Collections][observable-notebooks] | No true unchanged feed-repost was established in reviewed docs. | Distinct verbs for versions, organizing and proposed changes. |
| Kaggle | Public notebooks can be forked to experiment with code. [Docs][kaggle] | Copy & Edit appears in teaching material/discussion; official docs establish copying. [Teaching][kaggle-copy] | Reuse leads to an editable copy, not a disguised feed event. |

“Not established” is not a claim that a platform has never offered a feature.

### X: carry over documented behavior, not guesses

Documented:

- Original author identity plus reposter attribution.
- Plain repost versus authored quote.
- Self-reposting.
- Undo removes the repost, not the source.
- Source removal makes plain reposts unavailable.
- Protected sources cannot be reposted.
- Per-account repost suppression.
- Source-detail counts/lists and notifications.
- Replies to a quote do not automatically include the original author. [Publishing][x-how] [FAQ][x-faq]

X’s For You ranks candidates using interactions; official documentation describes Following as reverse chronological. Copy neither ranking nor engagement-as-relevance assumptions. [Recommender][x-timeline]

Not sufficiently established across current clients:

- Exact expansion of arbitrary nested quotes.
- Guaranteed first-original visibility in a quote-of-a-quote.
- Complete duplicate suppression.
- Exact timestamp precedence for every repost/Following interaction.
- Notification fan-out through arbitrary chains.
- Every interaction of blocked embedded authors and third-party commentary.

X distinguishes public viewing from blocked-account engagement, while FAQ filtering describes what appears in the viewer’s timeline. These are separate operations. [Safety][x-block] [FAQ][x-faq]

### Tumblr’s lesson

Preserve intermediary contributions. Reject progressive indentation. The 2015 redesign improved width through flattening but did not solve unbounded trail length. [Historical account][tumblr-tc] [Historical account][tumblr-verge]

For OpenBuilds:

- Store separate authored contributions.
- Never narrow the original tile to fit another level.
- Show a shallow trail and open the rest on demand.
- Preserve a direct original link when a middle disappears, subject to access.
- Never store old text as an inseparable public composite.

### Abuse evidence and limits

A research submission to the UK Parliament describes a 122,450-tweet case study and activity spikes after amplifier posts. Plain retweeting can also direct hostile attention. This is case-study evidence, not a universal causal estimate. [Research evidence][abuse-parliament]

A PLOS-hosted synthesis of more than 30 studies reports conflicting findings about quote tweeting and incivility, while describing harms from swarming. Quotes are not established as the sole or dominant abuse mechanism. [Review][abuse-plos]

Recommendation:

1. Allow useful commentary.
2. Offer targeted detachment.
3. Enforce blocks throughout rendered chains.
4. Rate-limit amplification.
5. Include visible chain/context in a moderator report.
6. Do not notify every ancestor at every hop.

Bluesky/Mastodon document removal controls and their rationale, not a numerical causal reduction in harassment. [Bluesky][bsky-detach] [Mastodon][masto-user]

### Read-before-reposting evidence

In September 2020, Twitter reported that prompts increased article opening by 40% and opening before retweeting by 33%. Those are historical company-reported experiment figures, not independent evidence of comprehension or expected results for builds. [Nieman Lab][read-nieman] [TechCrunch][read-tc]

OpenBuilds should always show the exact target, provide Read step/Read session/Open build, avoid pretending scrolling proves reading, and test target corrections and abandonment before imposing another warning. No Read badge or public completion indicator.

## 3. The words

### Definitions and 20 px icons

Use one consistent outline set. Icon names are implementation names, not visible captions.

| Label | One plain sentence | Icon |
|---|---|---|
| Repost | Pass this on to people who follow you, with optional words of your own. | Repeat2 |
| Repost with words | Put your words above this and pass them on together. | Repeat2 |
| Rebuild | Make your own version and publish it with credit to its source. | GitFork |
| Rebuild from here | Start your version with this piece and the context it needs. | GitFork |
| Share | Send a link outside OpenBuilds. | Share2 |
| Save | Keep this in your Library without posting it. | Bookmark |
| Comment | Add to the conversation about this work or post. | MessageCircle |
| Quote | Put an exact excerpt or piece into your comment. | Quote |
| Suggest an edit | Propose a changed version without changing the published work. | FilePenLine |
| Discuss in a space | Start a space post about this, with the work attached. | MessagesSquare |
| Ask for help with this piece | Ask a space to help with this piece of your work. | CircleHelp |
| Add to a draft | Copy this into an unpublished build you can edit. | FilePlus2 |
| Copy | Copy this piece’s content for use elsewhere. | Copy |
| Copy link | Copy the address of this exact piece. | Link |
| Watch | Get updates about this work or conversation. | Bell |
| Like | Show appreciation for this work or these words. | Heart |
| Undo repost | Stop passing this on from your profile and followers’ feeds. | Active Repeat2 |
| Remove attachment | Withdraw your work from this repost without deleting its author’s words. | Unlink |
| Edit | Change your published words or work in place. | Pencil |

### Repost versus Rebuild

Keep Repost. Shared “Re” is not reason enough to invent unfamiliar vocabulary. The collision is placement and visual metaphor:

- Repost uses returning arrows and opens a distribution composer.
- Rebuild uses a branching path and opens an editable draft with credit.
- Never put these two as adjacent unlabeled phone icons.
- Label prominent rebuild actions.
- Avoid a tiny hammer inside circular arrows: it combines refresh and rebuilding.
- Test the branch at actual 20 px in both themes.

### Feed row

```text
390 px · before
┌──────────────────────────────────────┐
│ Comment    Rebuild    Like     Save   │
└──────────────────────────────────────┘

390 px · after
┌──────────────────────────────────────┐
│ Comment    Repost     Like     Save … │
└──────────────────────────────────────┘

600 px · after
┌──────────────────────────────────────────────────────────┐
│ Comment        Repost        Like        Save          … │
└──────────────────────────────────────────────────────────┘
```

All targets are at least 44 × 44 px. Four primary groups can use 76 px each plus 44 px overflow and 16 px side insets. Counts sit beside icons, not in another control row. Do not add a desktop-only fifth primary action.

Rebuild remains:

- Build page: main labeled green action.
- Step viewer: labeled Rebuild from here below shared icons.
- Session viewer: Rebuild session in reuse area/menu.
- Authored repost: only against attached reusable work, never commentary.

Repost is neutral on reading surfaces. Its composer’s final Repost button is that view’s one green primary action.

### Piece menu

```text
Copy
Copy link
Repost
Share
Comment on this step
Suggest an edit
Discuss in a space
Ask for help with this piece
Add to a draft
Save
Watch
Rebuild from here
```

Preserve existing relative order. Adapt nouns, not ordering. Ask for help stays builder-only; Suggest an edit becomes Edit for the builder. Omit unsupported actions; temporarily unavailable actions explain why. Share invokes system sharing or a link panel. Repost opens the optional-text composer without another menu.

### Shared viewer icons

```text
Comment       Repost       Like       Save
```

| Viewer | Contextual action outside the shared row |
|---|---|
| Picture | Open source step |
| Step | Rebuild from here |
| Suggestion | View changes; builder decision controls |
| Output | Copy, Download or Open |
| Live result | Open result |
| Code | Copy file |
| Rebuild | Open build |
| Dataset sample | Open dataset |
| Session | Rebuild session |

### What merges

Merge attachment/destination infrastructure, not all user-facing intentions.

Discuss in a space uses the same composer engine, preselected to a space and community kind. Followers produce an event or authored repost; a space produces a community post. Both destinations use one authored object with two placements, not duplicate text or comment trees. Space eligibility/kind/moderation apply.

Do not merge Save with Repost, Quote with Repost with words, Add to a draft with Rebuild, Suggest an edit with Rebuild, or Share with Repost. They differ in publication, ownership or destination.

## 4. The full matrix

### Storage rules

| Code | Meaning |
|---|---|
| L | Live source reference plus event metadata; plain repost of published work |
| B | Live reference plus sanitized dated snapshot of exact selected content; authored repost |
| D | Sanitized snapshot of explicitly shared draft content; private provenance is not exposed |
| P | Pointer to authored repost, immediate parent and original subject; do not duplicate complete chain |
| X | Resolve plain repost to its underlying subject; not another authored target |

For B:

- Source permissions still govern display.
- Secret removal sanitizes or removes snapshot.
- Deletion, moderation and detachment can withdraw it.
- Ordinary edit shows Changed since reposted and View current.
- Plain reposts show current published content.
- Preview and feed use the same compact tile component.
- Server content-revision tokens detect changes before publication; these are not public build version numbers.

This extends the existing snapshot-plus-reference model for quoted comments to authored reposts. Ordinary published attachments elsewhere remain live references.

### Conversation routing

| Code | Destination |
|---|---|
| W | Build’s existing conversation with exact piece anchor |
| C | Original community post’s conversation |
| I | Conversation inherited by authored repost from original subject |
| D-C | Published carrier’s conversation, never private draft |

A reply to Tom stores the canonical conversation ID plus Tom’s contribution ID. The same record appears on Tom’s page and source conversation. Repost words are listed in the source Reposts view rather than all being dumped as unsolicited top-level comments. Replies remain discoverable with their anchors. Visibility restrictions remain per contribution.

### Lifecycle policies

| Code | Edited | Deleted or moderator-hidden | Source builder blocks reposter |
|---|---|---|---|
| W1 | Plain shows current; authored retains dated snapshot plus changed indication | Plain disappears from feeds; authored words remain with unavailable attachment and no further repost while root unavailable | Withdraw actor’s distribution and detach their authored embeds; commentary can remain |
| C1 | Same; Answered/state metadata stay live | Same; destination placement can be removed separately | Same; no new replies/reposts/mentions to source author |
| S1 | Suggestion status live; proposed-content snapshot retained | Suggestion content withdrawn; parent work not automatically removed | Detach redistribution of suggestion |
| D1 | Shared snapshot does not follow private draft edits | Carrier removal/revocation removes snapshot access | Withdraw distribution and detach |
| P1 | Edited words update; downstream can show changed indication | Remove missing contribution text downstream; preserve independently authorized surviving original | Evaluate contribution and original permissions separately |
| X1 | No editable body | Undo removes event only | Check underlying subject and actor permissions |

Site-wide hide withdraws everywhere; a space hide removes that placement only. A mute is a reader preference, not global deletion. Missing middle links cannot bypass deliberate detachment or source access.

### Notifications

| Code | Who is told |
|---|---|
| N-W | Builder receives grouped exact-piece activity; a different selected output author also receives activity |
| N-C | Selected post/reply/comment author; merely attached work does not notify its builder at every redistribution |
| N-S | Suggestion author; builder sees source-side activity without another default push |
| N-P | Directly selected commentary author; original builder gets grouped downstream activity, not every ancestor/hop |
| N-D | Explicit draft-snapshot sharer; private collaborators are never exposed |

A repost does not automatically subscribe its source author to all replies. Watch/direct replies remain distinct.

### Object matrix

“Yes” requires visibility, redistribution permission and destination eligibility.

| Object | Plain? | With words? | Stored | Feed | Press opens | Told | Lifecycle |
|---|---|---|---|---|---|---|---|
| Build | Yes | Yes | L / B | Existing build card, reason or words | Build page | N-W | W1 |
| One write-up thread post | Yes | Yes | L / B; stable post ID | Selected text/media; Post 2 of 3; build context | Build at selected post | N-W | W1; deleting post does not delete build |
| Entire write-up thread | Yes | Yes | Build reference plus write-up selection; L / B | First post and Show more | Build write-up | N-W | W1 |
| Rebuild | Yes | Yes | L / B; separate rebuild lineage | Existing rebuild card plus Rebuilt from | Rebuilder’s build | N-W to rebuilder; source watcher lineage activity | W1; upstream removal does not automatically delete independent derivative |
| Part | Yes | Yes | L / B | Name, totals, up to three session titles, build | Part reader | N-W | W1 |
| Session | Yes | Yes | L / B; ordered membership manifest | Name, harness, totals, real prompt/result preview | Whole-session viewer | N-W | W1; removed step shown as gap |
| Step | Yes | Yes | L / B | Existing compact step tile | Step viewer | N-W | W1 |
| Piece within step | Yes | Yes | L / B; piece ID and parent | Existing piece tile and step context | Appropriate focused viewer | N-W | W1; parent access required |
| Ask for help | Yes | Yes | L / B; Answered live | Existing question card | Original question | N-C | C1 |
| Request a build | Yes | Yes | L / B; Answered live | Existing request and attachments | Original request | N-C | C1 |
| Ask for feedback | Yes | Yes | L / B; Answered live | Existing feedback and attachments | Original post | N-C | C1 |
| Discuss | Yes | Yes | L / B | Existing discussion | Original post | N-C | C1; no invented Answered |
| Community reply | Yes | Yes | L / B; parent ID | Reply plus parent title/space | Original post at reply | N-C to reply author | C1; no membership bypass |
| Build/piece comment | Yes | Yes | L / B; comment and piece IDs | Comment, On Step 5, compact source | Source at comment | N-C | C1 plus work access |
| Suggested edit | Yes | Yes | L / B; proposed-content snapshot/status | Existing suggestion tile, proposer, target | Suggestion viewer | N-S | S1 |
| Picture | Yes | Yes | L / B; asset and container | Existing picture plus source | Picture viewer | N-W or N-C | Container lifecycle |
| Output | Yes | Yes | L / B; output and producing step | Existing output tile | Output viewer | N-W | W1 |
| Live result | Yes | Yes | Stable result; authored safe dated screenshot/metadata | Safe preview, no autorun | Result viewer; explicit Open result | N-W | W1; runtime failure differs from deletion |
| Dataset sample | Yes | Yes | Dataset/output plus immutable sample/columns/order/redaction selection; values snapshot | Existing sample and size/source | Same sample viewer | N-W | W1; never randomize on reopen |
| Plain repost | Resolve | Resolve | X | Underlying target with current distributor reason | Underlying target | According to target | X1 |
| Authored repost | Yes | Yes | P; downstream selected-commentary snapshot plus root | Current words, one preceding contribution, full-width original | Selected repost page; original directly | N-P | P1 plus original lifecycle |
| Explicitly shared draft piece | Yes after share published | Yes | D | Same tile; Shared from a draft on 16 Dec | Published snapshot, never draft | N-D | D1 |
| Unshared draft | No | No | Nothing | Never | Remain private | Nobody | Separate explicit sharing required |
| Highlighted prompt passage | Not initially | Not initially | Nothing as standalone repost | Repost whole step or quote in comment | Step/comment composer | Supported action | Defer range storage/context work |
| Like/Save/Watch event | No | No | Nothing | Never repostable | Not applicable | Nobody | Preferences/reactions, not authored work |

### Why allow comments, replies and suggestions?

They can contain the most useful explanation or correction. Banning them encourages screenshots and copied text with no traceable withdrawal path. Require parent context, preserve source audience limits, and never leak a private source’s title, text, thumbnail or identity through a public wrapper.

### Session tile

```text
┌──────────────────────────────────────┐
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│                                      │
│ Session 3 · Claude Code              │
│ The schema                           │
│ 3 steps · 7 outputs                  │
│                                      │
│ Add the migration from v1 files      │
│ Plan · src/config/migrate.ts         │
│ Open session                         │
└──────────────────────────────────────┘
```

Build title opens build; Open session opens continuous reader. The prompt is representative captured content, not an invented summary.

If Maya adds two steps: a plain repost becomes the current five-step session; an authored repost retains its three-step selection and Changed since reposted; View current opens five steps. Removed secrets never remain recoverable in the earlier snapshot.

### Credit and identity

- Step credits builder.
- Comment credits commenter and addressed work.
- Suggestion credits proposer and target builder.
- Rebuild leads with rebuilder; Rebuilt from credits source.
- Community post leads with post author; attachment credits its builder.
- Same person in two roles is named once; placement communicates relationship.
- Distributor never becomes builder.
- Missing middle does not erase independently visible original credit.
- Access restrictions outrank normal attribution presentation: no private/blocked identity leakage.

### Event identity versus authored identity

| Operation | Plain repost | Authored repost |
|---|---|---|
| Like | Underlying thing | Selected words |
| Save | Underlying thing | Authored repost |
| Comment | Underlying conversation | Same conversation, anchored to words |
| Repost | Resolve underlying thing | Pass on authored repost |
| Rebuild | Selected reusable work | Attached reusable work, never words |
| Copy link | Underlying URL | Authored repost URL |
| Undo/delete | Remove event | Withdraw authored contribution; preserve independent root pointers |
| Edit | Not available | Edit words in place, not target |
| Change target | Undo/new repost | New repost; do not replace target beneath reactions |


## 5. Every nesting case

### 5.0. Rules for reading these layouts

A plain repost is a distribution event, not an authored level. A repost with words is an authored contribution. The original work is an attachment, not another commentary level.

A collapsed card shows the selected author’s words, at most one preceding author’s words, a line for any further earlier contributions, and one original tile. Kit → Ana → Tom → Maya shows Kit, Ana, “1 earlier post,” and Maya’s work. Tom is folded; Maya is not.

Detail pages use the same initial limit. Earlier posts expand in place at full width. They never push the original behind another navigation step. Outlines in these wireframes mark layout regions, not literal borders. Use shaded surfaces in production. Phone viewport is 390 px with 16 px outer insets; successive commentary levels add no extra horizontal inset. Desktop cards/readers use 600 px; desktop viewers retain stage plus 400 px panel.

#### One source conversation, several entry points

A reply to Tom’s words stores the original conversation, target piece and Tom’s authored-post anchor. It appears on Tom’s page and in the source conversation as the same record. Source Reposts lists authored contributions; they do not all become unsolicited top-level Comments. Replies remain discoverable with their context. Piece filters remain.

#### Action ownership

| Selected thing | Like | Comment | Save | Repost | Rebuild |
|---|---|---|---|---|---|
| Original or plain repost | Original | Source conversation | Original | Original | Selected reusable work |
| Authored repost | Selected contribution | Source conversation, replying to selected words | Selected contribution | Selected contribution | Explicitly named attached work |
| Community post | Post | Original question/discussion | Post | Post | Only explicit reusable attachment |
| Rebuild | Rebuilder’s work | Rebuilder’s conversation | Rebuilder’s work | Rebuilder’s work | New version of rebuilder’s work |

No miniature action rows inside attachments. Open the original tile to react to the original. Rebuild menu labels name the actual target: Rebuild attached build / Rebuild from Step 5.

#### Press targets

- Name/avatar → profile.
- Authored words or contribution surface → that contribution’s page.
- Work tile → selected work.
- Step tile → that exact step viewer.
- Build title → that build page.
- Earlier posts → expand trail in place, without changing action ownership.
- Action controls never trigger enclosing-card navigation.
- Text selection never navigates.
- Keyboard exposes equivalent links; nothing depends on hover.

Use `/r/<id>` for authored repost routes; IDs are stable. Plain reposts have no equivalent public authored page. Their shared links resolve to the underlying thing. Internal activity/event links can resolve to it or a tombstone without making an event into content.

### 5.1. Tom plainly reposts Maya’s build

Tom adds distribution, not authorship. Maya’s existing card receives one reason.

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Tom Okafor reposted · 12 min         │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Maya’s build

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ I replaced the hand-written config   │
│ checks with a typed schema.          │
│                                      │
│ [ Rebuild ]                          │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Write-up                             │
│ Parts and sessions                   │
│ Comments                             │
│ Add a comment…                       │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Tom Okafor reposted · 12 min                               │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Maya’s build

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ I replaced the hand-written config checks with a typed     │
│ schema.                                                    │
│                                                            │
│ [ Rebuild ]                                                │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Write-up                                                   │
│ Parts and sessions                                         │
│ Comments                                                   │
│ Add a comment…                                             │
└────────────────────────────────────────────────────────────┘
```
Tom’s name opens Tom’s profile; Maya’s name opens hers. Post body, title and noninteractive card area open Maya’s build. There is no Tom repost page. Like, Comment, Save, Repost and Rebuild all target Maya’s build. Comment does not start a conversation with Tom.

### 5.2. Tom reposts Maya’s build with words

Tom’s words are an authored object; Maya’s build is independently openable.

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Tom Okafor · @tom · 12 min           │
│ A useful example of keeping old      │
│ config files working during a schema │
│ change.                              │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Tom’s repost page

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Tom Okafor · @tom · 12 min           │
│ A useful example of keeping old      │
│ config files working during a schema │
│ change.                              │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Reply to these words…                │
│                                      │
│ Replies                              │
│ No replies yet                       │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Tom Okafor · @tom · 12 min                                 │
│ A useful example of keeping old config files working       │
│ during a schema change.                                    │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Tom’s repost page

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Tom Okafor · @tom · 12 min                                 │
│ A useful example of keeping old config files working       │
│ during a schema change.                                    │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Reply to these words…                                      │
│                                                            │
│ Replies                                                    │
│ No replies yet                                             │
└────────────────────────────────────────────────────────────┘
```
Tom’s words open his page. Maya’s tile/title opens her build directly. Like, Save and Repost target Tom’s contribution. Comment replies to Tom inside Maya’s conversation. Rebuild attached build starts from Maya’s work and does not copy Tom’s commentary. On Maya’s page, actions switch to Maya’s build. A compact source tile need not reproduce the entire original write-up.

### 5.3. Ana plainly reposts Tom’s plain repost

Tom’s event is not an intermediate content object. Ana reposts Maya’s build.

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Ana Reyes reposted · 4 min           │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Maya’s build

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ I replaced the hand-written config   │
│ checks with a typed schema.          │
│                                      │
│ [ Rebuild ]                          │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Write-up                             │
│ Parts and sessions                   │
│ Comments                             │
│ Add a comment…                       │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Ana Reyes reposted · 4 min                                 │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Maya’s build

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ I replaced the hand-written config checks with a typed     │
│ schema.                                                    │
│                                                            │
│ [ Rebuild ]                                                │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Write-up                                                   │
│ Parts and sessions                                         │
│ Comments                                                   │
│ Add a comment…                                             │
└────────────────────────────────────────────────────────────┘
```
Ana’s name opens her profile; Maya’s content opens her build. Tom is not an authored or folded level. All actions target Maya’s build. An internal discovery reference may retain Tom’s event for diagnostics, not public ancestry or authorship. If both distributors qualify, group them under case 5.13.

### 5.4. Ana adds words to Tom’s plain repost

Ana is commenting on Maya’s build, not Tom. Composer preview contains Maya’s build with no Tom wrapper; target is Build, not Tom’s repost.

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Ana Reyes · @ana · 3 min             │
│ The schema and migration belong      │
│ together. This makes that clear.     │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Ana’s repost page

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Ana Reyes · @ana · 3 min             │
│ The schema and migration belong      │
│ together. This makes that clear.     │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Reply to these words…                │
│                                      │
│ Replies                              │
│ No replies yet                       │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Ana Reyes · @ana · 3 min                                   │
│ The schema and migration belong together. This makes that  │
│ clear.                                                     │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Ana’s repost page

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Ana Reyes · @ana · 3 min                                   │
│ The schema and migration belong together. This makes that  │
│ clear.                                                     │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Reply to these words…                                      │
│                                                            │
│ Replies                                                    │
│ No replies yet                                             │
└────────────────────────────────────────────────────────────┘
```
Ana’s words open Ana’s page; Maya’s tile opens the build. Like, Save and Repost target Ana; Comment replies to Ana within Maya’s conversation; Rebuild targets Maya’s build. Tom receives no authorship credit or reply notification. Ana may explicitly mention @tom as a discovery acknowledgment; the system does not invent it.

### 5.5. Ana plainly reposts Tom’s repost with words

Tom’s authored contribution—not merely its attachment—is selected.

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Ana Reyes reposted · 2 min           │
│                                      │
│ Tom Okafor · @tom · 12 min           │
│ A useful example of keeping old      │
│ config files working during a schema │
│ change.                              │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Tom’s repost page

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Tom Okafor · @tom · 12 min           │
│ A useful example of keeping old      │
│ config files working during a schema │
│ change.                              │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Reply to these words…                │
│                                      │
│ Replies                              │
│ No replies yet                       │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Ana Reyes reposted · 2 min                                 │
│                                                            │
│ Tom Okafor · @tom · 12 min                                 │
│ A useful example of keeping old config files working       │
│ during a schema change.                                    │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Tom’s repost page

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Tom Okafor · @tom · 12 min                                 │
│ A useful example of keeping old config files working       │
│ during a schema change.                                    │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Reply to these words…                                      │
│                                                            │
│ Replies                                                    │
│ No replies yet                                             │
└────────────────────────────────────────────────────────────┘
```
Ana’s name opens her profile. Tom’s name opens his profile; his words open his page. Maya’s tile opens her build. Like, Comment, Save and Repost target Tom; Rebuild targets Maya’s build. Ana has no new authored page. Undo removes her distribution, not Tom’s words. Resolving plain reposts must never strip words from authored reposts.

### 5.6. Ana adds words to Tom’s repost with words

Immediate source is Tom; original remains Maya’s build.

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Ana Reyes · @ana · 1 min             │
│ Especially useful when a CLI has     │
│ config files from several releases.  │
│                                      │
│ Tom Okafor · @tom                    │
│ A useful example of keeping old      │
│ config files working during a schema │
│ change.                              │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Ana’s repost page

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Ana Reyes · @ana · 1 min             │
│ Especially useful when a CLI has     │
│ config files from several releases.  │
│                                      │
│ Tom Okafor · @tom                    │
│ A useful example of keeping old      │
│ config files working during a schema │
│ change.                              │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Reply to these words…                │
│                                      │
│ Replies                              │
│ No replies yet                       │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Ana Reyes · @ana · 1 min                                   │
│ Especially useful when a CLI has config files from several │
│ releases.                                                  │
│                                                            │
│ Tom Okafor · @tom                                          │
│ A useful example of keeping old config files working       │
│ during a schema change.                                    │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Ana’s repost page

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Ana Reyes · @ana · 1 min                                   │
│ Especially useful when a CLI has config files from several │
│ releases.                                                  │
│                                                            │
│ Tom Okafor · @tom                                          │
│ A useful example of keeping old config files working       │
│ during a schema change.                                    │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Reply to these words…                                      │
│                                                            │
│ Replies                                                    │
│ No replies yet                                             │
└────────────────────────────────────────────────────────────┘
```
Ana’s words open her page. Tom’s words open his page, containing Tom plus Maya but not Ana. Maya’s tile opens the build. Outer actions target Ana; Tom’s page actions target Tom; original-page actions target Maya. Rebuild always explicitly names Maya’s attached work. Ana’s response to Tom is not silently rewritten as an independent comment about Maya.

### 5.7. Kit adds words to case 5.6

Stored chain: Kit → Ana → Tom → Maya. Initial visible stack: Kit → Ana → folded Tom → Maya.

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Kit Ward · @kit · Just now           │
│ Keeping migration separate from      │
│ validation is the part I would copy. │
│                                      │
│ Ana Reyes · @ana                     │
│ Especially useful when a CLI has     │
│ config files from several releases.  │
│                                      │
│ 1 earlier post                       │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Kit’s repost page

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Kit Ward · @kit · Just now           │
│ Keeping migration separate from      │
│ validation is the part I would copy. │
│                                      │
│ Ana Reyes · @ana                     │
│ Especially useful when a CLI has     │
│ config files from several releases.  │
│                                      │
│ 1 earlier post                       │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Reply to these words…                │
│                                      │
│ Replies                              │
│ No replies yet                       │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Kit Ward · @kit · Just now                                 │
│ Keeping migration separate from validation is the part I   │
│ would copy.                                                │
│                                                            │
│ Ana Reyes · @ana                                           │
│ Especially useful when a CLI has config files from several │
│ releases.                                                  │
│                                                            │
│ 1 earlier post                                             │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Kit’s repost page

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Kit Ward · @kit · Just now                                 │
│ Keeping migration separate from validation is the part I   │
│ would copy.                                                │
│                                                            │
│ Ana Reyes · @ana                                           │
│ Especially useful when a CLI has config files from several │
│ releases.                                                  │
│                                                            │
│ 1 earlier post                                             │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Reply to these words…                                      │
│                                                            │
│ Replies                                                    │
│ No replies yet                                             │
└────────────────────────────────────────────────────────────┘
```
Opening the fold inserts Tom’s contribution between Ana and Maya at full width:

```text
Tom Okafor · @tom
A useful example of keeping old config files working
during a schema change.

Hide earlier posts
```

Kit’s words open Kit; Ana’s words open Ana; revealed Tom opens Tom; Maya’s tile opens her build in one press. Expansion never changes the outer action owner. Like/Comment/Save/Repost on Kit’s row target Kit; on earlier pages they target the selected author. Rebuild targets Maya’s build. Preserve the pressed fold control’s viewport position; no auto-scroll to Tom or the top.

### 5.8. The same chains with Maya’s Step 5 as original

Nesting never changes the scope from step to build. The real tile retains Maya, build-title link, step identity, actual prompt title/preview, output summary and Open step. Build title and step tile are separate links.

#### 5.8a. Tom adds words to Step 5

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Tom Okafor · @tom · 12 min           │
│ This is the migration step I meant.  │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│                                      │
│ Step 5 · Prompt                      │
│ Add the migration from v1 files      │
│ Read the existing v1 configuration   │
│ files and add a migration into the   │
│ new schema…                          │
│                                      │
│ Plan · src/config/migrate.ts · 3     │
│ commands                             │
│ Open step                            │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Tom’s repost page

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Tom Okafor · @tom · 12 min           │
│ This is the migration step I meant.  │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│                                      │
│ Step 5 · Prompt                      │
│ Add the migration from v1 files      │
│ Read the existing v1 configuration   │
│ files and add a migration into the   │
│ new schema…                          │
│                                      │
│ Plan · src/config/migrate.ts · 3     │
│ commands                             │
│ Open step                            │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Reply to these words…                │
│                                      │
│ Replies                              │
│ No replies yet                       │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Tom Okafor · @tom · 12 min                                 │
│ This is the migration step I meant.                        │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│                                                            │
│ Step 5 · Prompt                                            │
│ Add the migration from v1 files                            │
│ Read the existing v1 configuration files and add a         │
│ migration into the new schema…                             │
│                                                            │
│ Plan · src/config/migrate.ts · 3 commands                  │
│ Open step                                                  │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Tom’s repost page

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Tom Okafor · @tom · 12 min                                 │
│ This is the migration step I meant.                        │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│                                                            │
│ Step 5 · Prompt                                            │
│ Add the migration from v1 files                            │
│ Read the existing v1 configuration files and add a         │
│ migration into the new schema…                             │
│                                                            │
│ Plan · src/config/migrate.ts · 3 commands                  │
│ Open step                                                  │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Reply to these words…                                      │
│                                                            │
│ Replies                                                    │
│ No replies yet                                             │
└────────────────────────────────────────────────────────────┘
```
Like/Save/Repost target Tom. Comment replies to Tom in Maya’s build conversation, scoped to Step 5. Rebuild from Step 5 targets that step. Step tile opens viewer; build title opens whole build.

#### 5.8b. Ana plainly reposts Tom’s words about Step 5

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Ana Reyes reposted · 4 min           │
│                                      │
│ Tom Okafor · @tom · 12 min           │
│ This is the migration step I meant.  │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│                                      │
│ Step 5 · Prompt                      │
│ Add the migration from v1 files      │
│ Read the existing v1 configuration   │
│ files and add a migration into the   │
│ new schema…                          │
│                                      │
│ Plan · src/config/migrate.ts · 3     │
│ commands                             │
│ Open step                            │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Tom’s repost page

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Tom Okafor · @tom · 12 min           │
│ This is the migration step I meant.  │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│                                      │
│ Step 5 · Prompt                      │
│ Add the migration from v1 files      │
│ Read the existing v1 configuration   │
│ files and add a migration into the   │
│ new schema…                          │
│                                      │
│ Plan · src/config/migrate.ts · 3     │
│ commands                             │
│ Open step                            │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Reply to these words…                │
│                                      │
│ Replies                              │
│ No replies yet                       │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Ana Reyes reposted · 4 min                                 │
│                                                            │
│ Tom Okafor · @tom · 12 min                                 │
│ This is the migration step I meant.                        │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│                                                            │
│ Step 5 · Prompt                                            │
│ Add the migration from v1 files                            │
│ Read the existing v1 configuration files and add a         │
│ migration into the new schema…                             │
│                                                            │
│ Plan · src/config/migrate.ts · 3 commands                  │
│ Open step                                                  │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Tom’s repost page

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Tom Okafor · @tom · 12 min                                 │
│ This is the migration step I meant.                        │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│                                                            │
│ Step 5 · Prompt                                            │
│ Add the migration from v1 files                            │
│ Read the existing v1 configuration files and add a         │
│ migration into the new schema…                             │
│                                                            │
│ Plan · src/config/migrate.ts · 3 commands                  │
│ Open step                                                  │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Reply to these words…                                      │
│                                                            │
│ Replies                                                    │
│ No replies yet                                             │
└────────────────────────────────────────────────────────────┘
```
Ana’s name opens her profile; she adds no authored level. Tom’s words open Tom’s page. Like/Comment/Save/Repost still target Tom; Rebuild targets Step 5. Original tile opens Step 5 directly.

#### 5.8c. Ana adds words to Tom’s words about Step 5

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Ana Reyes · @ana · 2 min             │
│ I would keep the old-file fixtures   │
│ beside this migration.               │
│                                      │
│ Tom Okafor · @tom                    │
│ This is the migration step I meant.  │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│                                      │
│ Step 5 · Prompt                      │
│ Add the migration from v1 files      │
│ Read the existing v1 configuration   │
│ files and add a migration into the   │
│ new schema…                          │
│                                      │
│ Plan · src/config/migrate.ts · 3     │
│ commands                             │
│ Open step                            │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Ana’s repost page

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Ana Reyes · @ana · 2 min             │
│ I would keep the old-file fixtures   │
│ beside this migration.               │
│                                      │
│ Tom Okafor · @tom                    │
│ This is the migration step I meant.  │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│                                      │
│ Step 5 · Prompt                      │
│ Add the migration from v1 files      │
│ Read the existing v1 configuration   │
│ files and add a migration into the   │
│ new schema…                          │
│                                      │
│ Plan · src/config/migrate.ts · 3     │
│ commands                             │
│ Open step                            │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Reply to these words…                │
│                                      │
│ Replies                              │
│ No replies yet                       │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Ana Reyes · @ana · 2 min                                   │
│ I would keep the old-file fixtures beside this migration.  │
│                                                            │
│ Tom Okafor · @tom                                          │
│ This is the migration step I meant.                        │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│                                                            │
│ Step 5 · Prompt                                            │
│ Add the migration from v1 files                            │
│ Read the existing v1 configuration files and add a         │
│ migration into the new schema…                             │
│                                                            │
│ Plan · src/config/migrate.ts · 3 commands                  │
│ Open step                                                  │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Ana’s repost page

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Ana Reyes · @ana · 2 min                                   │
│ I would keep the old-file fixtures beside this migration.  │
│                                                            │
│ Tom Okafor · @tom                                          │
│ This is the migration step I meant.                        │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│                                                            │
│ Step 5 · Prompt                                            │
│ Add the migration from v1 files                            │
│ Read the existing v1 configuration files and add a         │
│ migration into the new schema…                             │
│                                                            │
│ Plan · src/config/migrate.ts · 3 commands                  │
│ Open step                                                  │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Reply to these words…                                      │
│                                                            │
│ Replies                                                    │
│ No replies yet                                             │
└────────────────────────────────────────────────────────────┘
```
Outer actions target Ana. Tom’s text opens Tom and switches action ownership to Tom. Step tile opens Step 5 and switches ownership to the original. Rebuild from either commentary page starts from Step 5, not the whole build.

#### 5.8d. Kit adds words to Ana’s words about Step 5

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Kit Ward · @kit · Just now           │
│ The commands make this easier to     │
│ adapt to another repository.         │
│                                      │
│ Ana Reyes · @ana                     │
│ I would keep the old-file fixtures   │
│ beside this migration.               │
│                                      │
│ 1 earlier post                       │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│                                      │
│ Step 5 · Prompt                      │
│ Add the migration from v1 files      │
│ Read the existing v1 configuration   │
│ files and add a migration into the   │
│ new schema…                          │
│                                      │
│ Plan · src/config/migrate.ts · 3     │
│ commands                             │
│ Open step                            │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Kit’s repost page

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Kit Ward · @kit · Just now           │
│ The commands make this easier to     │
│ adapt to another repository.         │
│                                      │
│ Ana Reyes · @ana                     │
│ I would keep the old-file fixtures   │
│ beside this migration.               │
│                                      │
│ 1 earlier post                       │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│                                      │
│ Step 5 · Prompt                      │
│ Add the migration from v1 files      │
│ Read the existing v1 configuration   │
│ files and add a migration into the   │
│ new schema…                          │
│                                      │
│ Plan · src/config/migrate.ts · 3     │
│ commands                             │
│ Open step                            │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Reply to these words…                │
│                                      │
│ Replies                              │
│ No replies yet                       │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Kit Ward · @kit · Just now                                 │
│ The commands make this easier to adapt to another          │
│ repository.                                                │
│                                                            │
│ Ana Reyes · @ana                                           │
│ I would keep the old-file fixtures beside this migration.  │
│                                                            │
│ 1 earlier post                                             │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│                                                            │
│ Step 5 · Prompt                                            │
│ Add the migration from v1 files                            │
│ Read the existing v1 configuration files and add a         │
│ migration into the new schema…                             │
│                                                            │
│ Plan · src/config/migrate.ts · 3 commands                  │
│ Open step                                                  │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Kit’s repost page

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Kit Ward · @kit · Just now                                 │
│ The commands make this easier to adapt to another          │
│ repository.                                                │
│                                                            │
│ Ana Reyes · @ana                                           │
│ I would keep the old-file fixtures beside this migration.  │
│                                                            │
│ 1 earlier post                                             │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│                                                            │
│ Step 5 · Prompt                                            │
│ Add the migration from v1 files                            │
│ Read the existing v1 configuration files and add a         │
│ migration into the new schema…                             │
│                                                            │
│ Plan · src/config/migrate.ts · 3 commands                  │
│ Open step                                                  │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Reply to these words…                                      │
│                                                            │
│ Replies                                                    │
│ No replies yet                                             │
└────────────────────────────────────────────────────────────┘
```
Outer actions target Kit. Ana opens Ana; fold reveals Tom. Maya’s step opens in one press from Kit’s card or page; build title opens whole build. Rebuild from Step 5 stays unambiguous.

#### Shared step destination

```text
390 px · step viewer

┌──────────────────────────────────────┐
│ Close                       5 / 17 … │
│                                      │
│ Step 5 · Prompt                      │
│ Add the migration from v1 files      │
│                                      │
│ Read the existing v1 configuration   │
│ files and add a migration into the   │
│ new schema. Preserve unknown fields  │
│ and report anything that cannot be   │
│ migrated safely.                     │
│                                      │
│ Plan                                 │
│ 1. Read the old format…               │
│                                      │
│ src/config/migrate.ts                │
│ export function migrateConfig(…) {   │
│   …                                  │
│ }                                    │
│                                      │
│ 3 commands                           │
│ npm test                             │
│ …                                    │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│ Session 3 · Claude Code              │
│ Comment   Repost   Like   Save        │
│ [ Rebuild from here ]                │
│ Add a comment on this step…          │
└──────────────────────────────────────┘
```

```text
Desktop · stage + 400 px panel

┌────────────────────────────────────┬──────────────────────────────┐
│ Close                    5 / 17    │ Maya Chen · @maya            │
│                                    │ Typed config for an          │
│ Step 5 · Prompt                    │ open-source CLI              │
│ Add the migration from v1 files    │                              │
│                                    │ Session 3 · Claude Code      │
│ Read the existing v1 configuration │ The schema                   │
│ files and add a migration into the │                              │
│ new schema. Preserve unknown       │ Comment  Repost  Like  Save  │
│ fields and report anything that    │                              │
│ cannot be migrated safely.         │ [ Rebuild from here ]        │
│                                    │                              │
│ Plan                               │ Add a comment on this step…  │
│ 1. Read the old format…             │                              │
│                                    │ Comments                     │
│ src/config/migrate.ts              │                              │
│ export function migrateConfig(…) { │                              │
│   …                                │                              │
│ }                                  │                              │
│                                    │                              │
│ 3 commands                         │                              │
└────────────────────────────────────┴──────────────────────────────┘
```

All actions here target Step 5; commentary action ownership does not follow the reader into the original.

#### Phone readability limits

- Current contribution: six feed lines, then Show more.
- Immediate preceding contribution: three lines, then Show more.
- Prompt preview: four lines in existing compact tile mode.
- Outputs: two summary lines.
- Creator, build link, step identity and Open step are not clipped.
- Expansion adds height, never horizontal indentation.
- Detail page expands selected author’s complete words; step stays compact until opened.
- Tall cards may exceed one screen. Do not make work illegible to force a screen-sized card.

### 5.9. Tom reposts a step; Ana wants the whole build

Ana opens Repost, changes Target: Step 5 to Whole build, sees the replaced preview and publishes. Her words/destination remain. If entered from Tom’s words, Original build explicitly removes those words from the selected target. No hidden substitution.

Phone source card:

```text
┌──────────────────────────────────────┐
│ Tom Okafor reposted · 12 min         │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│                                      │
│ Step 5 · Prompt                      │
│ Add the migration from v1 files      │
│ Read the existing v1 configuration   │
│ files and add a migration into the   │
│ new schema…                          │
│                                      │
│ Plan · src/config/migrate.ts · 3     │
│ commands                             │
│ Open step                            │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Ana Reyes · @ana · Just now          │
│ The whole build is worth reading for │
│ the session structure.               │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Ana’s whole-build repost page

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Ana Reyes · @ana · Just now          │
│ The whole build is worth reading for │
│ the session structure.               │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Reply to these words…                │
│                                      │
│ Replies                              │
│ No replies yet                       │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Ana Reyes · @ana · Just now                                │
│ The whole build is worth reading for the session           │
│ structure.                                                 │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Ana’s whole-build repost page

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Ana Reyes · @ana · Just now                                │
│ The whole build is worth reading for the session           │
│ structure.                                                 │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Reply to these words…                                      │
│                                                            │
│ Replies                                                    │
│ No replies yet                                             │
└────────────────────────────────────────────────────────────┘
```
In the source card, step tile opens Step 5 and build title opens the build. Ana’s resulting attachment opens the whole build. Outer actions target Ana; Rebuild now says Rebuild attached build. No step-only ancestry appears publicly. Internal discovery references do not affect credit, notifications or conversation routing. Empty words yield a plain whole-build repost as in case 5.3.

### 5.10. Tom rebuilds Maya’s build; Ana reposts Tom’s rebuild

A rebuild is a new original for repost purposes. Credit: Tom as current builder, Maya in Rebuilt from, Ana as distributor.

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Ana Reyes reposted · 5 min           │
│                                      │
│ Tom Okafor · @tom · 20 min           │
│ I added validation for environment   │
│ variables and kept the file format.  │
│                                      │
│ Typed config with environment        │
│ overrides                            │
│ 4 sessions · 11 steps                │
│                                      │
│ Rebuilt from                         │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Tom’s rebuild

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Tom Okafor · @tom                    │
│ I added validation for environment   │
│ variables and kept the file format.  │
│                                      │
│ Typed config with environment        │
│ overrides                            │
│ 4 sessions · 11 steps                │
│                                      │
│ Rebuilt from                         │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│                                      │
│ [ Rebuild ]                          │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Write-up                             │
│ Parts and sessions                   │
│ Comments                             │
│ Add a comment…                       │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Ana Reyes reposted · 5 min                                 │
│                                                            │
│ Tom Okafor · @tom · 20 min                                 │
│ I added validation for environment variables and kept the  │
│ file format.                                               │
│                                                            │
│ Typed config with environment overrides                    │
│ 4 sessions · 11 steps                                      │
│                                                            │
│ Rebuilt from                                               │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Tom’s rebuild

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Tom Okafor · @tom                                          │
│ I added validation for environment variables and kept the  │
│ file format.                                               │
│                                                            │
│ Typed config with environment overrides                    │
│ 4 sessions · 11 steps                                      │
│                                                            │
│ Rebuilt from                                               │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│                                                            │
│ [ Rebuild ]                                                │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Write-up                                                   │
│ Parts and sessions                                         │
│ Comments                                                   │
│ Add a comment…                                             │
└────────────────────────────────────────────────────────────┘
```
Ana opens her profile. Tom’s text/title opens his rebuild. Maya’s name opens her profile; source title opens her build. Like/Comment/Save/Repost target Tom’s rebuild. Rebuild starts a new version of Tom’s work and preserves immediate/root build lineage. Discussion belongs to Tom’s build, not Maya’s. Maya’s attribution does not imply ownership of Tom’s conversation or control over independently published changes.

### 5.11. Tom reposts a community post carrying Maya’s step

Selected object is the help post, not its attached step. The sign-in attachment below is from relevant Lovable work, not the unrelated CLI migration example.

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Tom Okafor reposted · 8 min          │
│                                      │
│ Maya Chen · @maya · 25 min           │
│ Ask for help · Lovable               │
│                                      │
│ My Lovable app signs in locally but  │
│ not after deployment                 │
│                                      │
│ The redirect returns to localhost.   │
│ Which setting am I missing?          │
│                                      │
│ Step 4 · Prompt                      │
│ Add email sign-in                    │
│ Sign-in settings · Deployment log    │
│ Open step                            │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Maya’s original help post

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Maya Chen · @maya                    │
│ Ask for help · Lovable               │
│                                      │
│ My Lovable app signs in locally but  │
│ not after deployment                 │
│                                      │
│ The redirect returns to localhost.   │
│ Which setting am I missing?          │
│                                      │
│ Step 4 · Prompt                      │
│ Add email sign-in                    │
│ Sign-in settings · Deployment log    │
│ Open step                            │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Add a reply…                         │
│                                      │
│ Replies                              │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Tom Okafor reposted · 8 min                                │
│                                                            │
│ Maya Chen · @maya · 25 min                                 │
│ Ask for help · Lovable                                     │
│                                                            │
│ My Lovable app signs in locally but not after deployment   │
│                                                            │
│ The redirect returns to localhost. Which setting am I      │
│ missing?                                                   │
│                                                            │
│ Step 4 · Prompt                                            │
│ Add email sign-in                                          │
│ Sign-in settings · Deployment log                          │
│ Open step                                                  │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Maya’s original help post

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Maya Chen · @maya                                          │
│ Ask for help · Lovable                                     │
│                                                            │
│ My Lovable app signs in locally but not after deployment   │
│                                                            │
│ The redirect returns to localhost. Which setting am I      │
│ missing?                                                   │
│                                                            │
│ Step 4 · Prompt                                            │
│ Add email sign-in                                          │
│ Sign-in settings · Deployment log                          │
│ Open step                                                  │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Add a reply…                                               │
│                                                            │
│ Replies                                                    │
└────────────────────────────────────────────────────────────┘
```
Maya is named once because she authored the post and attached work. Its separate source link remains; full build context is available when opened. If another person wrote the post, show that author at top and Maya inside the attachment.

Tom opens his profile. Question title/body opens original question. Step tile opens sign-in step. Outer Like/Comment/Save/Repost target help post; Rebuild only exists through an explicit reusable attachment. Answers return to the original question. Answered updates live everywhere. Source membership restrictions still apply. If Tom adds words, actions target his framing and replies remain in question’s canonical conversation; direct reply to Maya remains available from original question.

### 5.12. Maya reposts Tom’s repost of her own build

Both meanings of Tom’s repost need an answer.

#### 5.12a. Tom made a plain repost

Maya resolves to her own build. It is an allowed self-repost; Tom does not become an author.

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Reposted by the builder · Just now   │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Maya’s own build

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ I replaced the hand-written config   │
│ checks with a typed schema.          │
│                                      │
│ [ Edit ]                             │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Write-up                             │
│ Parts and sessions                   │
│ Comments                             │
│ Add a comment…                       │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Reposted by the builder · Just now                         │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Maya’s own build

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ I replaced the hand-written config checks with a typed     │
│ schema.                                                    │
│                                                            │
│ [ Edit ]                                                   │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Write-up                                                   │
│ Parts and sessions                                         │
│ Comments                                                   │
│ Add a comment…                                             │
└────────────────────────────────────────────────────────────┘
```
Reposted by the builder avoids naming Maya twice and opens her profile. Actions target Maya’s build. For Maya, Edit replaces the primary Rebuild; Rebuild as a new build remains secondary. Tom receives no notification for content he did not author.

#### 5.12b. Tom added words

Maya passes on Tom’s authored contribution about her work.

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Reposted by the builder · Just now   │
│                                      │
│ Tom Okafor · @tom · 12 min           │
│ A useful example of keeping old      │
│ config files working during a schema │
│ change.                              │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Tom’s repost page

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Tom Okafor · @tom · 12 min           │
│ A useful example of keeping old      │
│ config files working during a schema │
│ change.                              │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Reply to these words…                │
│                                      │
│ Replies                              │
│ No replies yet                       │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Reposted by the builder · Just now                         │
│                                                            │
│ Tom Okafor · @tom · 12 min                                 │
│ A useful example of keeping old config files working       │
│ during a schema change.                                    │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Tom’s repost page

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Tom Okafor · @tom · 12 min                                 │
│ A useful example of keeping old config files working       │
│ during a schema change.                                    │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Reply to these words…                                      │
│                                                            │
│ Replies                                                    │
│ No replies yet                                             │
└────────────────────────────────────────────────────────────┘
```
Actions target Tom’s words, except explicit work reuse. Tom is notified; Maya is not notified about her own action on her own work. Build title still reaches Maya directly.

### 5.13. Two followed people repost the build an hour apart

09:00 Tom reposts; 09:10 reader sees it; 10:00 Ana reposts; 10:05 reader refreshes. Do not insert another copy or move the delivered card. Group distributors. Suppress another plain delivery for 24 hours after meaningful exposure. New authored words remain a distinct subject. The duration is a product default to test, not a research-derived optimum.

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Tom Okafor and Ana Reyes reposted    │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Maya’s build

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│                                      │
│ I replaced the hand-written config   │
│ checks with a typed schema.          │
│                                      │
│ [ Rebuild ]                          │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Write-up                             │
│ Parts and sessions                   │
│ Comments                             │
│ Add a comment…                       │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Tom Okafor and Ana Reyes reposted                          │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Maya’s build

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ I replaced the hand-written config checks with a typed     │
│ schema.                                                    │
│                                                            │
│ [ Rebuild ]                                                │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Write-up                                                   │
│ Parts and sessions                                         │
│ Comments                                                   │
│ Add a comment…                                             │
└────────────────────────────────────────────────────────────┘
```
The grouped reason omits one ambiguous shared age. Press it to open the people list; each row opens a profile. Card content opens Maya’s build; all actions target it.

```text
390 px · sheet                  Desktop · dialog

┌──────────────────────────┐    ┌──────────────────────────────┐
│ Reposted           Close │    │ Reposted                Close│
│                          │    │                              │
│ Tom Okafor · @tom        │    │ Tom Okafor · @tom · 09:00    │
│ 09:00                    │    │ Ana Reyes · @ana · 10:00     │
│                          │    │                              │
│ Ana Reyes · @ana         │    └──────────────────────────────┘
│ 10:00                    │
└──────────────────────────┘
```

| Situation | Result |
|---|---|
| Neither occurrence shown yet | One grouped card at newest eligible event before fixed request cutoff |
| Tom already seen | Ana does not create another occurrence or alter position |
| Five distributors | Tom Okafor and 4 others reposted; list exposes eligible people |
| Maya original already seen | No plain redelivery during same suppression window |
| Build and Step 5 reposted | Different subjects; both may appear |
| Different authored commentary | Separate chronological posts |
| Undo/repost | No fresh delivery inside window |
| Tom’s reposts hidden | Remove Tom’s eligibility; Ana can still qualify it |

Update an on-screen grouped reason without moving the card or silently replacing its body during text selection.

### 5.14. A middle contribution is deleted, hidden or blocked

Use Kit → Ana → Tom → Maya’s Step 5. Ana becomes unavailable while Maya’s step remains public and independently authorized for Kit. Keep a placeholder rather than pulling Tom upward to impersonate the missing immediate parent. Remove Ana from snapshots too.

#### Phone · 390 px · feed card

```text
┌──────────────────────────────────────┐
│ Kit Ward · @kit · Just now           │
│ The commands make this easier to     │
│ adapt to another repository.         │
│                                      │
│ Post deleted                         │
│                                      │
│ 1 earlier post                       │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│                                      │
│ Step 5 · Prompt                      │
│ Add the migration from v1 files      │
│ Read the existing v1 configuration   │
│ files and add a migration into the   │
│ new schema…                          │
│                                      │
│ Plan · src/config/migrate.ts · 3     │
│ commands                             │
│ Open step                            │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Phone · 390 px · opens Kit’s surviving repost page

```text
┌──────────────────────────────────────┐
│ Back                                 │
│ …                                    │
│                                      │
│ Kit Ward · @kit · Just now           │
│ The commands make this easier to     │
│ adapt to another repository.         │
│                                      │
│ Post deleted                         │
│                                      │
│ 1 earlier post                       │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│                                      │
│ Step 5 · Prompt                      │
│ Add the migration from v1 files      │
│ Read the existing v1 configuration   │
│ files and add a migration into the   │
│ new schema…                          │
│                                      │
│ Plan · src/config/migrate.ts · 3     │
│ commands                             │
│ Open step                            │
│                                      │
│ Comment   Repost   Like   Save       │
│                                      │
│ Reply to these words…                │
│                                      │
│ Replies                              │
│ No replies yet                       │
└──────────────────────────────────────┘
```

#### Desktop · 600 px reading column · feed card

```text
┌────────────────────────────────────────────────────────────┐
│ Kit Ward · @kit · Just now                                 │
│ The commands make this easier to adapt to another          │
│ repository.                                                │
│                                                            │
│ Post deleted                                               │
│                                                            │
│ 1 earlier post                                             │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│                                                            │
│ Step 5 · Prompt                                            │
│ Add the migration from v1 files                            │
│ Read the existing v1 configuration files and add a         │
│ migration into the new schema…                             │
│                                                            │
│ Plan · src/config/migrate.ts · 3 commands                  │
│ Open step                                                  │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

#### Desktop · 600 px reading column · opens Kit’s surviving repost page

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                  …                    │
│                                                            │
│ Kit Ward · @kit · Just now                                 │
│ The commands make this easier to adapt to another          │
│ repository.                                                │
│                                                            │
│ Post deleted                                               │
│                                                            │
│ 1 earlier post                                             │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│                                                            │
│ Step 5 · Prompt                                            │
│ Add the migration from v1 files                            │
│ Read the existing v1 configuration files and add a         │
│ migration into the new schema…                             │
│                                                            │
│ Plan · src/config/migrate.ts · 3 commands                  │
│ Open step                                                  │
│                                                            │
│ Comment   Repost   Like   Save                             │
│                                                            │
│ Reply to these words…                                      │
│                                                            │
│ Replies                                                    │
│ No replies yet                                             │
└────────────────────────────────────────────────────────────┘
```
The same phone/desktop card/page layouts apply with the following exact substitutions:

| Cause | Placeholder | Reveal? | Surviving content |
|---|---|---|---|
| Ana deletes contribution | Post deleted | No | Kit and independently authorized Maya remain |
| Site hide | Post hidden | No | Same unless also restricted |
| Reader blocks Ana | Post from a blocked account | No in-place reveal | Hide Ana’s identity/body, preserve independent Maya |
| Ana blocks reader | Post unavailable | No | Do not reveal block reason |
| Reader mutes Ana | Post from a muted account · Show | This occurrence only | Reveal does not unmute or retarget actions |
| Attachment deliberately withdrawn | Attachment removed | No | Evaluate authorization; root pointer cannot defeat withdrawal |

Expand earlier posts to reveal Tom below the placeholder. If Tom is also missing, show another tombstone; do not reconstruct a seamless false conversation. A direct old link to Ana opens a tombstone page, not Kit or Tom.

#### Phone · 390 px · direct deleted-contribution page

```text
┌──────────────────────────────────────┐
│ Back                                 │
│                                      │
│ Post deleted                         │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│                                      │
│ Step 5 · Prompt                      │
│ Add the migration from v1 files      │
│ Read the existing v1 configuration   │
│ files and add a migration into the   │
│ new schema…                          │
│                                      │
│ Plan · src/config/migrate.ts · 3     │
│ commands                             │
│ Open step                            │
│                                      │
│ Replies                              │
│ No replies                           │
└──────────────────────────────────────┘
```

#### Desktop · 600 px · direct deleted-contribution page

```text
┌────────────────────────────────────────────────────────────┐
│ Back                                                       │
│                                                            │
│ Post deleted                                               │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│                                                            │
│ Step 5 · Prompt                                            │
│ Add the migration from v1 files                            │
│ Read the existing v1 configuration files and add a         │
│ migration into the new schema…                             │
│                                                            │
│ Plan · src/config/migrate.ts · 3 commands                  │
│ Open step                                                  │
│                                                            │
│ Replies                                                    │
│ No replies                                                 │
└────────────────────────────────────────────────────────────┘
```

Show the surviving original on that tombstone only when its link/credit remain independently permitted. No actions on deleted contribution. Surviving permitted replies stay with the canonical anchor; their existence does not restore deleted words.

On Kit’s surviving page: Like/Save target Kit; Comment replies to Kit; Repost selects Kit’s sanitized contribution; Rebuild targets authorized Step 5. Maya remains one press away. Tom requires expansion plus pressing his words. Ana’s placeholder has no profile/content/reaction targets. New reposts never republish removed text from old snapshots.

If the original is also unavailable, replace the tile, not merely its Open control:

#### Phone · 390 px · original unavailable

```text
┌──────────────────────────────────────┐
│ Kit Ward · @kit · Just now           │
│ The commands make this easier to     │
│ adapt to another repository.         │
│                                      │
│ Post deleted                         │
│                                      │
│ 1 earlier post                       │
│                                      │
│ Work unavailable                     │
│                                      │
│ Comment   Repost   Like   Save   …   │
└──────────────────────────────────────┘
```

#### Desktop · 600 px · original unavailable

```text
┌────────────────────────────────────────────────────────────┐
│ Kit Ward · @kit · Just now                                 │
│ The commands make this easier to adapt to another          │
│ repository.                                                │
│                                                            │
│ Post deleted                                               │
│                                                            │
│ 1 earlier post                                             │
│                                                            │
│ Work unavailable                                           │
│                                                            │
│ Comment   Repost   Like   Save   …                         │
└────────────────────────────────────────────────────────────┘
```

Like/Save may remain for Kit’s words. Repost and Rebuild are unavailable while original withdrawn. Comment depends on continuing conversation access: deletion with retained discussion differs from blocked access or a locked conversation. Unavailable action copy: This work is unavailable. Never leak cached private/blocked creator identity. Original-visible rules apply only to accessible originals.

### 5.15. Action ownership acceptance table

| Location | Like | Comment | Save | Repost | Rebuild |
|---|---|---|---|---|---|
| Tom plain / Ana plain of Tom plain | Maya build | Maya conversation | Maya build | Maya build | Maya build |
| Tom words | Tom contribution | Reply to Tom in Maya conversation | Tom | Tom | Maya build |
| Ana plain of Tom words | Tom | Reply to Tom | Tom | Tom | Maya build |
| Ana words about Tom | Ana | Reply to Ana | Ana | Ana | Maya build |
| Kit words about Ana | Kit | Reply to Kit | Kit | Kit | Maya build |
| Any authored level rooted in Step 5 | Selected author | Reply to selected author, Step 5 scope | Selected contribution | Selected contribution | Step 5 |
| Step 5 viewer | Step 5 | Direct step comment | Step 5 | Step 5 | Step 5 |
| Ana repost of Tom rebuild | Tom rebuild | Tom build conversation | Tom rebuild | Tom rebuild | Tom rebuild |
| Tom plain of help post | Help post | Original help conversation | Help post | Help post | Explicit attachment only |
| Kit after Ana deletion | Kit | Reply to Kit | Kit | Sanitized Kit | Authorized original |
| Ana tombstone | Unavailable | Surviving permitted discussion only | Unavailable | Unavailable | Surviving work tile only |

### 5.16. History and return behavior

1. Feed → authored page pushes route and preserves feed position.
2. Earlier authored page pushes another route; Back returns to later contribution at same position.
3. Original step opens viewer over current route, reflected in URL.
4. Close returns to exact opener/scroll position.
5. Build-title link navigates to build page, not disguised step viewer.
6. Direct step links open same viewer over underlying build; Close returns to build.
7. Earlier-post expansion changes local expansion, not action owner/URL.
8. Browser Back closes only most recent layer.

Keyboard focus returns to precise invoking control. Touch restores visual position, not top of tall chain.

### 5.17. General rule

A plain repost passes on its selected subject without adding an authored level; words create a new contribution with its own address and reactions but the source’s conversation. Show selected words, at most one preceding contribution and one full-width original tile, folding earlier words rather than shrinking/hiding work. Original tiles open exact work directly, and actions belong to the contribution or work whose page/outer row the reader is using.


## 6. The repost window

### 6.1. Open the window directly

Pressing Repost opens the composer immediately. No preliminary Repost / Repost with words menu.

| Route | Plain repost | With words |
|---|---|---|
| Preliminary menu | Open menu → choose Repost | Open menu → choose with words → publish |
| Direct composer | Open composer → publish | Open composer → write → publish |

Both take two presses for a plain repost. Direct composition removes one choice for authored reposts and exposes the exact selected object before either outcome. Heading: Repost. Placeholder: Add your words… Empty text is valid for Followers. Final button: Repost.

Empty text previews the original; nonempty previews words above it. Selecting authored commentary previews that contribution plus original, with nesting limit. Space destination exposes its additional required fields. Do not call empty-text publication Quick repost.

### 6.2. One composer, three entry points

| Entry | Initial selection |
|---|---|
| Feed outer Repost | Outer subject: original for plain, contribution for authored |
| Build page | Whole build |
| Step viewer | Exact step |
| Session global Repost | Whole session |
| Repost step inside session | Exact step |
| Code viewer | Selected file |
| Picture viewer | Current picture |
| Community post | Post with existing attachment relationship |

Entry changes initial target, not feature. Scope replacement always updates preview.

### 6.3. Desktop layouts

600 px centered composer; scroll body with heading/final controls available.

#### From feed card: Tom’s words · desktop

```text
┌────────────────────────────────────────────────────────────┐
│ Repost                                      Close          │
│                                                            │
│ Add your words…                                            │
│                                                            │
│ Tom Okafor · @tom                                          │
│ This is the migration step I meant.                        │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│                                                            │
│ Step 5 · Prompt                                            │
│ Add the migration from v1 files                            │
│ Read the existing v1 configuration files and add a         │
│ migration into the new schema…                             │
│                                                            │
│ Plan · src/config/migrate.ts · 3 commands                  │
│ Open step                                                  │
│                                                            │
│ Target: These words                 ▾                      │
│ To: Followers                       ▾                      │
│                                                            │
│ [ Repost ]                                                 │
└────────────────────────────────────────────────────────────┘
```

#### From build page · desktop

```text
┌────────────────────────────────────────────────────────────┐
│ Repost                                      Close          │
│                                                            │
│ The session structure is worth borrowing.                  │
│                                                            │
│ Maya Chen · @maya · 16 Dec                                 │
│ Typed config for an open-source CLI                        │
│ 9 sessions · 17 steps                                      │
│                                                            │
│ I replaced the hand-written config checks with a typed     │
│ schema.                                                    │
│ Open build                                                 │
│                                                            │
│ Target: Whole build                 ▾                      │
│ To: Followers                       ▾                      │
│                                                            │
│ [ Repost ]                                                 │
└────────────────────────────────────────────────────────────┘
```

#### From step viewer: 900-word prompt · desktop

```text
┌────────────────────────────────────────────────────────────┐
│ Repost                                      Close          │
│                                                            │
│ The compatibility checks are the useful part here.         │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│                                                            │
│ Step 5 · Prompt                                            │
│ Add the migration from v1 files                            │
│ Read the existing v1 configuration files and add a         │
│ migration into the new schema. Preserve unknown fields and │
│ report anything that cannot be migrated safely…            │
│                                                            │
│ 900 words · Read full prompt                               │
│ Plan · src/config/migrate.ts · 3 commands                  │
│                                                            │
│ Target: This step                   ▾                      │
│ To: Followers                       ▾                      │
│                                                            │
│ [ Repost ]                                                 │
└────────────────────────────────────────────────────────────┘
```

### 6.4. Phone with keyboard open

Use full-screen composition, not a short sheet above keyboard. At 390 px, respond to actual visual viewport; keyboard heights vary. Textarea starts at two lines and grows to four before internally scrolling. Never scale the preview into a miniature.

#### From feed card: Tom’s words · phone

```text
┌──────────────────────────────────────┐
│ Repost                         Close │
│                                      │
│ The fixtures matter as much as the   │
│ migration code.                      │
│                                      │
│ Tom Okafor · @tom                    │
│ This is the migration step I meant.  │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│ Step 5 · Prompt                      │
│ Add the migration from v1 files      │
│ Read step                            │
│                                      │
│ Target: These words                  │
│ ▾                                    │
│ To: Followers                        │
│ ▾                                    │
│                                      │
│ [ Repost ]                           │
│ ──────────────────────────────────   │
│ System keyboard                      │
└──────────────────────────────────────┘
```

#### From build page · phone

```text
┌──────────────────────────────────────┐
│ Repost                         Close │
│                                      │
│ The session structure is worth       │
│ borrowing.                           │
│                                      │
│ Maya Chen · @maya · 16 Dec           │
│ Typed config for an open-source CLI  │
│ 9 sessions · 17 steps                │
│ Open build                           │
│                                      │
│ Target: Whole build                  │
│ ▾                                    │
│ To: Followers                        │
│ ▾                                    │
│                                      │
│ [ Repost ]                           │
│ ──────────────────────────────────   │
│ System keyboard                      │
└──────────────────────────────────────┘
```

#### From step viewer: 900-word prompt · phone

```text
┌──────────────────────────────────────┐
│ Repost                         Close │
│                                      │
│ The compatibility checks are the     │
│ useful part here.                    │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│ Step 5 · Prompt                      │
│ Add the migration from v1 files      │
│ Read the existing v1 configuration…  │
│ 900 words · Read full prompt         │
│                                      │
│ Target: This step                    │
│ ▾                                    │
│ To: Followers                        │
│ ▾                                    │
│                                      │
│ [ Repost ]                           │
│ ──────────────────────────────────   │
│ System keyboard                      │
└──────────────────────────────────────┘
```

At smaller heights, body scrolls. Never drop creator, target identity, destination or final button. Read full prompt opens a temporary reading subview and dismisses keyboard; returning restores selection but reopens keyboard only when textarea is focused.

### 6.5. Exact preview does not require full expansion

| Content | Preview | Inspection |
|---|---|---|
| 900-word prompt | Title; first four desktop lines; at least one keyboard-constrained phone line; word count | Read full prompt |
| 200-line code | Filename, language, eight desktop lines / three compact phone lines, line count | Read file |
| Nine-piece step | Prompt excerpt; first three piece names; 6 more pieces | Expand list and open existing viewers |
| Forty-step session | Name, harness, totals, first real prompt excerpt, available result | Read session |
| Long commentary | Current contribution and one previous, clipped by feed rules | Read words / earlier posts |

Pieces follow captured order, never guessed importance.

#### Code-file target · Desktop

```text
┌────────────────────────────────────────────────────────────┐
│ Repost                         Close                       │
│                                                            │
│ This migration keeps unknown fields instead of dropping    │
│ them.                                                      │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│ Step 5                                                     │
│                                                            │
│ src/config/migrate.ts                                      │
│ TypeScript · 200 lines                                     │
│ export function migrateConfig(input: LegacyConfig) {       │
│   const migrated = { ...input };                           │
│   …                                                        │
│ Read file                                                  │
│                                                            │
│ Target: This file                   ▾                      │
│ To: Followers                       ▾                      │
│                                                            │
│ [ Repost ]                                                 │
└────────────────────────────────────────────────────────────┘
```

#### Code-file target · Phone · keyboard open

```text
┌──────────────────────────────────────┐
│ Repost                         Close │
│                                      │
│ This keeps unknown fields.           │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│ Step 5                               │
│ src/config/migrate.ts                │
│ TypeScript · 200 lines               │
│ export function migrateConfig(…) {   │
│   const migrated = { ...input };     │
│   …                                  │
│ Read file                            │
│                                      │
│ Target: This file                    │
│ ▾                                    │
│ To: Followers                        │
│ ▾                                    │
│                                      │
│ [ Repost ]                           │
│ ──────────────────────────────────   │
│ System keyboard                      │
└──────────────────────────────────────┘
```

#### Whole-session target · Desktop

```text
┌────────────────────────────────────────────────────────────┐
│ Repost                         Close                       │
│                                                            │
│ A short session showing the schema and migration decisions │
│ together.                                                  │
│                                                            │
│ Maya Chen · @maya                                          │
│ Typed config for an open-source CLI                        │
│                                                            │
│ Session 3 · Claude Code                                    │
│ The schema                                                 │
│ 3 steps · 7 outputs                                        │
│                                                            │
│ Add the migration from v1 files                            │
│ Plan · src/config/migrate.ts · 3 commands                  │
│ Read session                                               │
│                                                            │
│ Target: This session                ▾                      │
│ To: Followers                       ▾                      │
│                                                            │
│ [ Repost ]                                                 │
└────────────────────────────────────────────────────────────┘
```

#### Whole-session target · Phone · keyboard open

```text
┌──────────────────────────────────────┐
│ Repost                         Close │
│                                      │
│ The schema and migration together.   │
│                                      │
│ Maya Chen · @maya                    │
│ Typed config for an open-source CLI  │
│ Session 3 · Claude Code              │
│ The schema                           │
│ 3 steps · 7 outputs                  │
│ Read session                         │
│                                      │
│ Target: This session                 │
│ ▾                                    │
│ To: Followers                        │
│ ▾                                    │
│                                      │
│ [ Repost ]                           │
│ ──────────────────────────────────   │
│ System keyboard                      │
└──────────────────────────────────────┘
```

Use the same tile components after publication. Keyboard constraints reduce visible preview, never change selection.

### 6.6. Scope changes without losing words

```text
Target

○ These words       — only from an authored repost
○ This file
● This step
○ This session
○ This part         — only if named part exists
○ Whole build
```

Only actual containing scopes plus current subject appear. Retain words/destination; replace tile immediately; restore per-scope preview position when switching back. Final request contains selected subject ID, not merely a scope label. Revalidate containment/access server-side. Authored contribution and original remain distinct choices. No arbitrary second build picker. After publication, target replacement requires a new repost.

### 6.7. Highlighting one line

Do not ship arbitrary line reposts initially. Selection supports Copy and Quote in a comment; Repost selects the step/file. Later excerpts need source ranges, context access, Excerpt from Step 5, change detection, full redaction/permission handling and no untraceable quote image.

### 6.8. Destinations

```text
To

● Followers
○ A space
○ Followers and a space
```

Selecting space adds:

```text
Space    Lovable                                      ▾
Kind     Discuss                                      ▾
Title    What the migration pattern gets right
```

- Followers needs no extra fields.
- Space requires kind and title, maximum 160 characters.
- Discuss defaults; all four kinds remain.
- Body may be empty when title/attachment suffice; title makes an authored object.
- Both means one object, two placements, shared words/likes/conversation anchor.
- Moderator can remove space placement without removing follower placement.
- Private/member-only space cannot combine with public follower placement.
- Private source cannot leave its space.
- Destination never widens source access.

Membership copy: Join this space to post. Invitation copy: Only invited members can post. Preserve draft; never silently fall back to Followers.

### 6.9. Content allowed in the words

- 2,000 characters including mentions/links.
- Paragraphs, plain links, existing mention picker.
- Up to four pictures with alt text.
- One optional own published step labeled Your example.

Attachment order:

```text
Tom’s words
Maya’s original step
Your example: Tom’s Step 8
```

Original stays first; phone stacks rather than halves width. Reply remains in original conversation, anchored to Tom. To comment directly on Tom’s example, open it.

No arbitrary second-builder attachments initially, no private draft shortcut, inline execution, multi-post composer thread or formatting that imitates source tiles.

### 6.10. Over the viewer, not inside its panel

Desktop composer overlays entire viewer; phone composer is full-screen modal route. Underlying viewer stays mounted or has restorable state:

```text
viewer mode
selected subject ID
collection ID
current step ID
scroll anchor + pixel offset
expanded exceptional outputs
panel target
comment draft
```

Viewer is inert while composing; it cannot swipe to another target. Modal focus/background behavior follows WAI guidance. [Dialog pattern][wai-dialog]

Post/cancel returns to exact position and invoking control, preserves separate comment draft, never advances item or scrolls session to top. Preview reading is one temporary layer above composer; close returns to composer.

### 6.11. Publish, Undo, edit

Plain success: Reposted · Undo. Source icon becomes active; Undo also remains in menu. Undo removes event/distribution, not others’ reposts. Undo/repost never refreshes suppression window.

Authored success: Posted · View · Undo. View opens authored page. Source plain icon activates only if a separate plain event exists; Your posts with words can list commentary. Undo withdraws authored object and restores draft; already-created replies survive under tombstone. Later edits update words/pictures in place; deletion withdraws contribution. No timestamp bump; no target replacement.

### 6.12. Exceptional composition states

- Signed out: readable preview; Sign in to repost.
- Offline: keep local draft, disable publish, say You’re offline. Your words are kept on this device.
- Failure: retain all fields, Retry with same idempotency key.
- Unknown outcome: check key before another write.
- Already plain: Already reposted; Undo repost / Add words.
- Own work: allowed, no warning.
- Changed source: This step changed. Review the current step. Refresh exact preview without losing words.
- Deleted/revoked: deny publish; offer Copy your words and Close.
- Possible secret: hold privately and highlight safely. Nothing public before checks pass.

## 7. The viewers

### 7.1. Exact target

| Viewer | Repost selects | Never silently selects | Preview |
|---|---|---|---|
| Picture | Current asset + containing source | Gallery, step or build | Picture and source context |
| Step | Current step with captured inputs/outputs | Whole session | Existing step tile |
| Suggestion | Suggestion and proposed changes; live status | Original alone or accepted result | Existing suggestion tile |
| Output | Current output | All producing-step outputs | Existing output tile |
| Live result | Published result; authored safe dated preview | Promise of permanent runtime availability | Safe screenshot/metadata |
| Code | Current file | Selected lines, neighboring files or whole step | File tile and line count |
| Rebuild | Current rebuilder’s build | Upstream build | Rebuild card plus Rebuilt from |
| Dataset sample | Exact manifest/columns/rows/order | Fresh randomized sample | Existing sample preview |

Code selection supports Copy selection, not implicit excerpt repost. Result capture excludes auth cookies, private runtime state and user-entered forms.

### 7.2. Location

```text
Desktop panel
┌──────────────────────────────────────┐
│ What it is                           │
│ Creator · source · exact piece       │
│                                      │
│ Story                                │
│                                      │
│ Comment   Repost   Like   Save        │
│                                      │
│ [ Contextual action ]                │
│                                      │
│ Comment box                          │
│ Conversation                         │
└──────────────────────────────────────┘

Phone footer
┌──────────────────────────────────────┐
│ Piece title                          │
│ Creator · place                      │
│ Comment   Repost   Like   Save        │
│ Add a comment…                       │
└──────────────────────────────────────┘
```

Copy file/Rebuild from here stay labeled/menu actions, not a viewer-specific fifth icon. During item loading disable actions until visible content and selected ID agree; never repost the previous item under a newly displayed image.

## 8. Whole sessions in the viewer

### 8.1. Research: choose reading, not gesture arbitration

| Family | Evidence | Consequence |
|---|---|---|
| Stories | Published guides describe side taps for segments and horizontal account navigation; not a current first-party cross-client contract. [Guide][stories-animoto] [Guide][stories-pcmag] | Good for bounded short items, not evidence for long documents. |
| Reels-style video | Bounded swipe-selected media is relevant comparison; current long-caption behavior was not adequately established across clients. | Do not depend on undocumented scroll-to-feed handoff. |
| TikTok Photo Mode | Historical launch describes self-paced photo carousel. [TikTok][tiktok-photo] | Internal navigation may differ, but adds gesture vocabulary. |
| E-books | Apple documents continuous vertical scrolling and Scroll theme. [Apple][apple-books] [Asset guide][apple-scroll] | Continuous document plus explicit controls. |
| PDF | Adobe distinguishes continuous from single-page left/right navigation. [Adobe][adobe-view] | Choose mode explicitly, never infer from overscroll. |
| Article reader | Safari presents relevant text/images in a dedicated view. [Apple][safari-reader] | Stable reading beats surrounding feed navigation. |

Session mode is continuous reading. No vertical gesture changes session or closes it; no pull-harder/second-swipe boundary.

### 8.2. Phone gesture contract

| Action | Result |
|---|---|
| Swipe up | Scroll down |
| Swipe down | Scroll up |
| Overscroll | Remain in session |
| Horizontal code/table drag | Scroll that content |
| Picture pinch | Existing zoom |
| Close | Close reader |
| Previous/Next session | Explicit session change |
| System Back | Return one layer |
| Text selection | Select; never navigate |

No horizontal session swipe either: code/tables need it. Preserve swipe item navigation only on non-scrollable media. Long step/code/output content uses reading plus explicit Previous/Next; no swipe-close on scrollable content. Unzoomed pictures may retain swipe-close. This deliberately corrects the old blanket phone gesture rule because long steps share the conflict.

### 8.3. Item identity

```text
Step mode:     ordered build steps → Result
Session mode:  sessions in selected part/build
Asset mode:    existing asset collection
```

Step counter: 5 of 17. Session header: Session 3 of 9. Reading position: Step 5 · 2 of 3. Build step numbers remain stable; local ordinal is distinct. Session may contain build Steps 4, 5 and 6.

### 8.4. Phone layout

```text
390 px · session reading

┌──────────────────────────────────────┐
│ Close             Session 3 of 9   … │
│                                      │
│ The schema                           │
│ Claude Code · 3 steps · 7 outputs    │
│                                      │
│ Step 5 · 2 of 3                Jump ▾│
├──────────────────────────────────────┤
│ Add the migration from v1 files      │
│ Prompt                               │
│                                      │
│ Read the existing v1 configuration   │
│ files and add a migration into the   │
│ new schema…                          │
│                                      │
│ Plan                                 │
│ 1. Read the old format…               │
│ 2. Preserve unknown fields…           │
│                                      │
│ src/config/migrate.ts                │
│ export function migrateConfig(…) {   │
│   …                                  │
│ }                                    │
│                                      │
│ Commands                             │
│ npm test                             │
│ …                                    │
│                                      │
│ Comment on step      Repost step   … │
│                                      │
│ Step 6                               │
│ Run the compatibility fixtures       │
│ …                                    │
├──────────────────────────────────────┤
│ Comment   Repost   Like   Save        │
│ Add a comment on this session…       │
└──────────────────────────────────────┘
```

Fixed bottom actions target session; in-step actions explicitly say step. Accessible names include exact target: Repost session: The schema / Repost Step 5: Add the migration from v1 files. Position label follows reading location, not action target. Creator/build appear at document beginning/info menu, not every step.

### 8.5. Desktop panel stays on session

```text
┌────────────────────────────────────┬──────────────────────────────┐
│ Close        Session 3 of 9        │ Maya Chen · @maya            │
│                                    │ Typed config for an          │
│ Step 5 · 2 of 3             Jump ▾ │ open-source CLI              │
│                                    │                              │
│ Add the migration from v1 files    │ The schema                   │
│                                    │ Claude Code                  │
│ Prompt                             │ 3 steps · 7 outputs          │
│ Read the existing v1 configuration │                              │
│ files and add a migration into the │ Comment  Repost  Like  Save  │
│ new schema…                        │                              │
│                                    │ [ Rebuild session ]          │
│ Plan                               │                              │
│ 1. Read the old format…             │ Add a comment on this        │
│                                    │ session…                     │
│ src/config/migrate.ts              │                              │
│ export function migrateConfig(…) { │ Comments                     │
│   …                                │ Session                      │
│ }                                  │                              │
│                                    │                              │
│ Comment on step   Repost step    … │                              │
│                                    │                              │
│ Step 6                             │                              │
│ Run the compatibility fixtures     │                              │
└────────────────────────────────────┴──────────────────────────────┘
```

Comment on step explicitly pins panel:

```text
Comments: Step 5                     ×
Add a comment on this step…
```

Scrolling never retargets a box. Close target returns to session. Drafts remain per explicit target. Pinned offscreen step stays identified; Go to step restores stage. Global row remains session-scoped. Phone step comments use existing sheet; dismiss restores reading anchor.

### 8.6. Step ↔ session

Step view has Session 3 · The schema / Read session. It enters full session at Step 5 heading and retains return marker. In-session Open step opens step mode; Close returns to its session location.

Store session ID, step ID, block ID and offset, not just percent/pixels. If block removed, choose nearest surviving block in step; if step removed, next surviving step; say Your previous place changed. Never silently choose another session.

### 8.7. End

```text
End of session

Previous session          Next session

View Result
```

Explicit navigation only. Final session replaces Next session with Open Result. No overscroll advancement. Result is build-level, not a fabricated final step in each session. If absent: No Result shared.

### 8.8. Fully expanded with protective limits

Every normal prompt, response, plan, file, command and picture is open in captured order.

| Content | Presentation |
|---|---|
| Normal prompt/response | Complete captured text |
| 200-line code | All lines; highlighting may arrive later |
| 5,000-line output | First 200; 4,800 more lines · Show all |
| Dataset | Schema/count/fixed 20-row sample; Open dataset |
| Binary/archive | Metadata, available preview, Download |
| Video/audio | Player/poster, no autoplay |
| Missing response | Response not captured |
| Intentionally omitted | Content not shared |
| Removed secret | Content removed |
| Fetch failure | Couldn’t load this output · Retry |

Show all fetches permitted text and expands in place preserving anchor; Collapse output at heading. If unsafe size, offer dedicated ranged reader/download and state limit honestly. Fully expanded means document structure, not unbounded dataset/executable rendering.

### 8.9. Orientation and Jump

```text
The schema

Step 4   Define the configuration schema
Step 5   Add the migration from v1 files
Step 6   Run the compatibility fixtures
```

For 80 steps, search titles, preserve captured order, expose necessary missing-step gaps, never engagement-sort. Explicit jump focuses heading. Passive scroll updates label, not focus. Current step is last heading crossing reading line under sticky header; long output remains in producing step.

### 8.10. Parallel work, loops and agents

- Ran alongside requires captured timing; otherwise Related session.
- Agent launch retains launch step and links to sessions.
- Multiple agents list in captured launch order, no importance ranking.
- Loop turns open in captured order; large runs get Turn 1 of 40 jump list.
- Repeated logs may truncate; whole turns are not silently summarized.
- Previously folded loop opens in session mode.
- Missing turns: Turns not captured.
- Session repost includes its sequence plus related links, not every linked session’s full content.
- Totals may include 2 linked sessions only if capture establishes them.

### 8.11. Repost controls

Global Repost → session. In-step Repost step → exact step. Never let global action follow visible step. Composer states Target: This session / This step. Underlying reader is inert during writing.

### 8.12. Performance

1. Fetch ordered manifest with types/sizes/image dimensions.
2. Load selected/nearby ordinary text first, batch remainder.
3. Keep loaded text mounted.
4. Plain preformatted code before highlighting.
5. Highlight near viewport, worker where appropriate.
6. Reserve picture dimensions.
7. Load near-viewport previews; full resolution separately.
8. No offscreen media/executable initialization.
9. Keep measured heights/stable anchors.
10. Load jump target before final scroll.
11. Load remaining text supports complete search/reading.
12. Never label unloaded content absent.

content-visibility: auto can defer rendering while retaining loaded DOM/accessibility content; it does not fetch missing content and needs hidden-element testing. Prefer this over wholesale unmounting for normal text. [MDN][mdn-visibility] [web.dev][webdev-visibility]

If later profiling needs virtualization, retain nonvirtualized reading and full search. Acceptance: selected step readable before entire download; no image/highlight jump; exact composer restoration; real 80-step phone fixture; 5,000-line output does not block; measure memory on real captures.

### 8.13. Keyboard and screen readers

Follow dialog pattern: focus enters, stays in active modal and returns to trigger. For long structured content initially focus heading, not an entire-document description. [WAI][wai-dialog]

- Name: Session 3: The schema.
- Initial focus: session/requested step heading.
- Native heading hierarchy.
- Page Down/Space/arrows retain scrolling; no global arrow hijacking.
- Previous/Next/Close labeled buttons.
- Escape closes top layer; preserve/confirm nonempty draft.
- No shortcuts while typing.
- Code scroll regions keyboard reachable.
- No continuous position announcements; explicit jump may announce Step 5, 2 of 3.
- Short polite loading announcement.
- No full session aria-describedby.
- Captured reading order.
- Reflow body; horizontal scrolling only where needed for code/tables. [Reflow][wai-reflow]

### 8.14. Parts and whole builds

Extend reading infrastructure, not unconditional massive expansion. Part reader starts with session headings/summaries and explicit Expand sessions. Whole-build reader follows write-up/parts/sessions/Result. Session reader expands ordinary blocks by default. Exact anchors and return behavior persist; do not download all outputs across a large build automatically.


## 9. Feed rules

### 9.1. Exact rules

1. Reverse chronological only; engagement never participates in ordering.
2. Original builds, rebuilds and community posts use original publication time.
3. Authored reposts use their publication time.
4. Plain events use event time at first eligible delivery.
5. Original publication date remains separately visible.
6. Editing never changes ordering time.
7. Replies never bump.
8. Everyone excludes plain events, which add no content.
9. Everyone includes public authored reposts.
10. Following includes eligible plain/authored reposts from followed people.
11. Followed topics qualify original work; plain events gain no global topic reach merely from attachment topics.
12. Plain display key is selected subject ID.
13. Authored display key is its own ID.
14. Plain repost of authored contribution groups around that contribution, not root build.
15. Step/session/file/build are distinct keys.
16. Multiple eligible plain events yield one occurrence.
17. Delivered occurrences never move because of later events.
18. Undelivered occurrence uses newest eligible event at request cutoff.
19. Meaningfully seen subjects suppress plain redelivery for 24 hours.
20. Below-fold loading is not exposure; exposure never ranks.
21. Original and plain redistributions share suppression key.
22. New authored commentary is not suppressed because attachment was seen.
23. Own work may appear when others pass it on, under same suppression rules.
24. Feed session has fixed cutoff; later events sit behind New posts, never inject into current scroll.
25. Undo/repost creates no new delivery within suppression window.
26. Access/moderation/block changes may withdraw even from fixed session.
27. Newly eligible old events receive no fabricated timestamp.
28. At most one reason per card.
29. Counts never affect eligibility/order/grouping priority.
30. Signed-out Everyone uses publication order/request-local deduplication, not invasive cross-visit tracking.

### 9.2. Filters

Retain All / Builds / Rebuilds / Posts.

- Builds: original builds and directly reposted pieces from non-rebuild builds.
- Rebuilds: rebuilt builds and directly reposted pieces from them.
- Posts: community posts and authored reposts.
- Plain events inherit selected subject category.
- Authored repost appears in Posts even if its attachment is a build.

Preference: Show plain reposts — On. Per-profile: Hide plain reposts. This does not hide authored commentary; muting the person does. No extra permanent top-level repost feed tab.

### 9.3. An enthusiastic reposter

Do not hide chronological ordering behind diversity ranking. Instead:

- Plain: 10 per rolling hour, 30 per rolling day.
- Authored: 5 per rolling hour, 20 per rolling day.
- No bulk or auto-repost-on-save.
- Global/per-person suppression controls.
- Stable-object deduplication.
- Temporary stricter spam limits.

Initial operational defaults, not research-derived optimum or growth mechanic.

### 9.4. Reason wording

| Eligible distributors | Reason |
|---|---|
| One | Tom Okafor reposted |
| Two | Tom Okafor and Ana Reyes reposted |
| Three or more | Tom Okafor and 4 others reposted |
| Original builder | Reposted by the builder |

Newest eligible distributor first on formation; freeze ordering in current session. Group ages live in people list. Repost reason replaces Following/other optional reason. Community source space is content context, not another reason.

### 9.5. Duplicate examples

| Sequence | Result |
|---|---|
| Tom 09:00; Ana 10:00; first reader load 10:10 | One grouped occurrence at 10:00 |
| Tom seen 09:10; Ana 10:00 | No second occurrence; add Ana to reason without movement |
| Maya original seen 08:00; Tom 09:00 | No plain redelivery inside 24h |
| Tom Step 5; Ana Session 3 | Both, distinct selections |
| Different authored words on same step | Separate chronological posts |
| Kit plainly reposts Ana’s authored post | Group around Ana, not Maya |
| Tom undo/repost | No exposure refresh |
| New followed distributor after suppression expires | Eligible new occurrence, original date retained |
| Same work in two eligible placements | One subject occurrence |

### 9.6. Special cards

No pictures: text/context, no empty media. Forty-step build: normal card/totals, never forty previews. Step: Step 5 · Prompt and real tile. Session: title/harness/totals. Thread: existing first-post/Show more. Single write-up post: Post 2 of 3. Rebuild: preserve Rebuilt from.

## 10. Community, builder’s side and everywhere else

### 10.1. Help travels; answers return

Plain help repost opens original reply box. Authored help repost replies to selected framing within original conversation. Open question to answer asker directly. Answered stays live independent of snapshots. Existing watch/direct reply notification settings apply; do not notify asker for every like on commentary. Public viewing does not bypass member-only replying.

### 10.2. Cross-space distribution

Public posts may be discussed in another eligible space with its own kind/title. Original space remains visible. Canonical source conversation receives destination-anchored replies. Destination moderators control placement; source moderators control source. Source removal withdraws embeds everywhere; destination removal does not delete original. No outward private-source cross-space reposting initially.

Public work discussed privately retains private commentary/replies. Canonical storage does not make every contribution public. Builder is not granted private-space membership by being discussed there.

### 10.3. Discussions about this build

A space post directly attaching work appears in existing Discussions list, filtered by access:

```text
The migration pattern is useful here
Discuss · CLI builders · Ana Reyes
Step 5
```

One row per authored space post; group multiple references. Redistributing that discussion adds no duplicate row. Follower-only authored posts belong in Reposts. Private discussion/counts invisible to nonmembers. Suggestions and rebuilds retain separate lists.

### 10.4. Builder notifications

Group by build/day with piece detail:

```text
Your build and its pieces were reposted 200 times
Typed config for an open-source CLI
Build · 3 sessions · 12 steps
```

First eligible event creates activity; later ones update group. Default push/email is daily digest, configurable. Authored posts have readable list. Direct mentions/replies keep existing behavior. Third/fourth hops do not notify all ancestors. Selected commentary author receives relevant activity; builder gets grouped downstream view. Access-filter lists/counts; never expose private discussion by notification.

### 10.5. Source lists and counts

```text
Reposts
All   With words

Whole build
Parts
Sessions
Steps and files
```

- 3 reposts = three active visible direct records: plain plus authored.
- One person may have one plain event and several distinct authored contributions; they count separately.
- Downstream authored-chain activity is separate: Shared through 8 posts.
- Build rollup: 18 reposts of this build and its pieces.
- Rebuilds do not increase repost counts.
- Step detail can show own direct count.
- Do not display every count in every feed action row.
- No leaderboards, milestones or most-reposted sorting.

### 10.6. Creator controls

```text
Allow reposts with words     On / Off
Remove from this repost
Block this person
Report
```

Public work allows plain redistribution by default. Authored repost enabled by default with opt-out. Future-policy change does not automatically retract all old authorized posts. Individual removal withdraws embed and dependent downstream representations. Blocking revokes blocked actor’s redistribution and prevents future engagement. Independent legitimate rebuilds are not deleted just because builder blocks rebuilder. Secret/violating derivative artifacts remain subject to safety removal.

Amplification permission differs from reuse-with-credit permission; say so in publishing terms. Bluesky/Mastodon demonstrate detachment/revocation separate from deleting others’ words; do not claim proven elimination of harassment. [Bluesky][bsky-detach] [Mastodon][masto-user]

### 10.7. Other surfaces

| Surface | Behavior |
|---|---|
| Build page | Neutral Repost; scope-filtered source list; Rebuild primary |
| Profile | Reposts tab for plain/authored; authored also in Posts; Builds remains authored builds |
| Profile Reposts | Chronological; All / With words; undo removes events |
| Library | Plain saves subject; authored saves contribution/attachment relationship |
| Unavailable saved item | Tombstone preserves collection placement, not forbidden snapshot |
| Activity | Group opens exact source piece or selected contribution |
| Search | Authored words and originals indexed; plain events are not duplicate documents |
| Search order | Newest first with type/person/space filters; no engagement ranking |
| Rebuilds list | Derivatives only |
| Discussions | Authored space discussions only |
| Shared work | Unique eligible work subjects, grouping discussions |
| iOS/Android | Same backend subjects/permissions/composer; native share/back adaptation |
| Signed out | Public reading; sign-in for engagement |
| Deep link | Selected contribution plus directly openable original |

Posts/Reposts tabs are alternate views, not duplicate publications.

### 10.8. Link previews

Plain Share copies underlying canonical URL. Authored preview:

```text
Tom Okafor on OpenBuilds
“This is the migration step I meant.”

Maya Chen
Step 5 · Add the migration from v1 files
Typed config for an open-source CLI
```

Current excerpt first; creator/type included. No unchecked code screenshots, whole recursive chain or public private-content preview. Private: OpenBuilds · Sign in to view. Deleted/hidden: This post is unavailable. Rebuild identifies rebuilder/source. Dates distinguish relevant snapshots. Purge own metadata/assets; no guarantee external services immediately discard cached previews.

### 10.9. Small-site abuse controls

1. Repost limits.
2. Authored opt-out/detachment.
3. Chain-aware blocks.
4. Single report with contribution/context/source IDs.
5. Moderator authorized trail view.
6. Temporary repost suspension.
7. Space placement removal.
8. Site-wide hide.
9. Existing appeal/contact route.
10. No public punitive scores.

Reasons: Harassment / Private information / Secret or password / Spam / Missing credit / Other.

Do not automatically classify criticism as harassment. Moderators need source context and whether it is correction, warning or targeting. Amplification can enable harassment; evidence does not establish quotes as sole/main cause. [Research][abuse-parliament] [Review][abuse-plos]

### 10.10. Secret removal is withdrawal, not ordinary edit

Immediate:

- Mark unsafe subject/revision.
- Deny affected snapshots/previews.
- Stop pending publication jobs/downloads.
- Withdraw generated images/search excerpts/Open Graph assets.
- Quarantine known copied descendants.
- Invalidate active clients without relying on client invalidation as access control.

Remediation:

- Sanitize source, snapshots, copied repost words, drafts and known derivatives.
- Regenerate safe previews.
- Restricted search of controlled copies.
- No secrets in logs/notifications/moderator email.
- Re-enable only checked artifacts.
- Tell builder to revoke/rotate credential.

Backups/exports: restore-time redaction ledger, operator-only historical access, published retention. Never promise instant erasure from immutable backup or third-party screenshot. Govern snapshots rather than permanently embedding arbitrary public JSON.

## 11. Every state

| State | Exact interface copy | Behavior |
|---|---|---|
| Empty optional words | Add your words… | Plain follower repost allowed |
| Missing space title | Add a title | Required |
| Preview loading | Loading preview… | Stable skeleton; publish disabled |
| Empty reposts | No reposts yet | No chase-first prompt |
| Empty replies | No replies yet | Permitted box remains |
| Conversation loading | Loading comments… | Never retarget box |
| Preview failure | Couldn’t load this preview. Try again. | Retry; retain draft |
| Publish failure | Couldn’t repost. Your words are still here. | Same idempotency key |
| Unknown outcome | Checking whether this posted… | Status check before write |
| Signed out | Sign in to repost | Preserve target through sign-in |
| Offline | You’re offline. Your words are kept on this device. | No automatic background publication |
| Own work | No warning | Normal flow |
| Already plain | Already reposted | Undo repost / Add words |
| Plain success | Reposted · Undo | Return |
| Authored success | Posted · View · Undo | Return |
| Undo | Repost undone | Inactive state |
| Delete | Delete this post? | Delete / Cancel |
| Close nonempty | Keep these words? | Keep draft / Discard / Continue writing |
| Edited original | Changed since reposted | View current |
| Changed while composing | This step changed. Review the current step. | Refresh preview |
| Deleted original | Work deleted | No snapshot bypass |
| Deleted middle | Post deleted | Surviving permitted context |
| Moderator hide | Post hidden | No reveal |
| Private/inaccessible | Work unavailable | No private identity leak |
| Blocked middle | Post from a blocked account | No inline reveal |
| Muted middle | Post from a muted account · Show | Reveal occurrence only |
| Detached | Attachment removed | Words may remain |
| Secret removed | Content removed | No View previous |
| Suspected secret | Possible secret found. Review the highlighted text. | Private hold |
| Scanner unavailable | Checks couldn’t finish. Try again. | Fail closed |
| Rate limit | You’ve reached the repost limit. Try again at 14:30. | Actual server-supplied time |
| Authored mode forbidden | Words can’t be added to this work. | Plain may remain |
| Membership | Join this space to post | Preserve draft |
| Invitation | Only invited members can post | No fallback |
| Placement removed | Removed from this space | Other placement independent |
| Closed discussion | This conversation is closed | Existing readable replies remain |
| Missing capture | Response not captured | Not loading failure |
| Large output loading | Loading remaining lines… | Preserve anchor |
| Changed anchor | Your previous place changed | Nearest surviving position |
| Runtime failure | The result isn’t available right now | Retry / Open build |
| Interrupted app | Draft restored | Recheck access |

Adapt object noun. Local drafts clear on sign-out; never claim storage succeeded before it did.

## 12. Storage and access

### 12.1. Architecture

Separate plain events; existing authored posts for words; stable subject registry; canonical conversation with explicit target/audience. Do not revive retired reblogs.

| Approach | Benefit | Problem |
|---|---|---|
| Everything in reposts | Superficially simple | Duplicates text/replies/media/edit/moderation |
| Everything community posts | Existing renderer | Forces distribution-only event into space lifecycle |
| Separate events + authored posts | Lightweight distribution, unified authored content | Needs shared subject/attachment layer |
| Complete nested JSON | Easy first render | Stale access, copied secrets, difficult remediation |

Choose separate events plus authored posts.

### 12.2. Proposed schema

Map names to existing equivalents rather than duplicating systems.

#### subjects

```text
id                    uuid primary key
kind                  build | part | session | step | piece |
                      post | reply | comment | suggestion |
                      asset | result | dataset_sample
entity_id             uuid
build_id              uuid nullable
creator_id            uuid
parent_subject_id     uuid nullable
conversation_id       uuid
visibility_scope_id   uuid
state                 active | deleted | hidden | quarantined
content_revision      bigint
safety_revision       bigint
created_at            timestamptz
```

Unique kind/entity_id. No duplicated source text. build_id means containing build, not automatically a community post’s conversation. IDs survive renumbering.

#### Existing posts, extended

```text
record_kind           community | repost
author_id
title                 nullable
body
community_kind        nullable
conversation_id
published_at
edited_at
state
```

Keep existing IDs. Follower-only authored repost uses repost kind. Space destination uses community kind/title. One object can have follower and space placements.

#### post_sources

```text
id
post_id
role                  source | own_example
subject_id
immediate_post_id     nullable
original_subject_id
snapshot_id           nullable
authorization_id
ordinal
```

subject_id is selected thing; immediate_post_id is selected earlier commentary; original_subject_id reaches source directly. Plain event is never an authored parent.

#### repost_events

```text
id
actor_id
subject_id
created_at
undone_at             nullable
idempotency_key
```

```text
partial unique (actor_id, subject_id) where undone_at is null
unique (actor_id, idempotency_key)
index (actor_id, created_at desc, id desc)
index (subject_id, created_at desc, id desc)
```

Keep undo history privately for limits/anti-bumping, not public archive.

#### snapshots

```text
id
source_subject_id
source_content_revision
captured_at
safe_payload_location
state                 pending | safe | withdrawn | quarantined
safety_revision
manifest
```

Session manifest records ordered membership/content needed for exact snapshot. Prefer normalized blocks or referenced sanitized blobs over repeating complete session in every authored post.

#### redistribution_authorizations

```text
id
source_subject_id
post_id               nullable
actor_id
allowed_mode
granted_at
revoked_at            nullable
revocation_reason     nullable
safety_revision
```

Explicit targeted detachment and blocked-actor withdrawal.

#### post_placements

```text
id
post_id
destination_kind      followers | space
space_id              nullable
created_at
state                 active | removed | pending
```

Appropriate destination uniqueness. Initially at most one follower plus one space placement per authored object.

#### Existing comments/replies, extended

```text
conversation_id
target_subject_id
reply_to_comment_id   nullable
reply_to_post_id      nullable
visibility_scope_id
```

Post anchor permits authored-repost replies without unrelated discussion island.

#### content_dependencies

```text
consumer_subject_id
source_subject_id
dependency_kind       embed | snapshot | copied_content
snapshot_id           nullable
```

Supports withdrawal, source listings and remediation. Server validation/FKs prevent invented lineage.

#### Feed support

```text
feed_sessions
  id, user_id, cutoff_at, expires_at,
  last_scanned_time, last_scanned_event_id

feed_session_items
  session_id, display_key, sort_time, sort_id, source_event_id

feed_exposures
  user_id, display_key, first_seen_at, suppress_until
```

Reuse existing notifications, blocks, mutes, memberships/moderation. These are responsibilities, not ten mandatory new tables when equivalents exist.

### 12.3. Chain reads

Authored object stores immediate source, original subject, conversation and authorization. Normal hydration returns current contribution, one predecessor, original compact tile and earlier count in one RPC response. One application read does not mean no SQL joins.

Deeper trail loads on demand using parent pointers, cycle rejection and bounded pages. Display limit is not storage-depth limit. Do not fetch full ancestry on every feed read. Dependency links can materialize ancestor relations when needed. Cached root pointer is not current permission.

### 12.4. Feed construction

Unified event projection:

```text
build publication
rebuild publication
community-post publication
authored-repost publication
plain-repost event

Fields:
event_id, actor_id, subject_id, display_key,
event_time, event_kind
```

UNION ALL, indexed eligibility, keyset pagination. Never merge independently paginated lists in browser.

```text
1. Establish feed session and fixed cutoff T.
2. Read eligible raw events older than raw cursor, newest first.
3. Apply access and actor filters.
4. Resolve plain events to subject display key.
5. Exclude active exposure-suppression keys.
6. Exclude keys already delivered in current session.
7. Choose next distinct keys in event order.
8. Batch hydrate compact cards.
9. Batch add eligible distributor summaries.
10. Persist delivered keys/stable positions.
11. Return cards and last raw event scanned.
```

Scan bounded batches (e.g. 100), return up to 20; continue within execution budget, otherwise return short page plus continuation. Cursor uses last raw scanned event, not merely last visible card. Unique session/key prevents concurrent duplicate delivery. Exposure records only meaningful viewport appearance. Recheck permissions on hydration/engagement. Never cursor on mutable counts/names.

Fixed cutoff plus persisted delivered keys gives application stability. Do not hold database transaction across user scroll. PostgreSQL snapshots apply inside a transaction, not across unrelated HTTP requests. [PostgreSQL][postgres-isolation]

### 12.5. Publication and counts

Transactional publication:

1. Actor validation.
2. Target/destination validation.
3. Content/safety revision check.
4. Completed checks verification.
5. Event or post creation.
6. Authorization/placement creation.
7. Feed event.
8. Grouped activity queue.
9. Commit.

No half-created public post. Maintained counters reconcile against source records; access-filter displays; exclude pending/failure; undo/deletion affect active count; placements are not extra reposts; counters never authorize.

### 12.6. Independent access questions

```text
Can viewer see words?
Can viewer see original?
May original embed here?
May actor redistribute?
May viewer join conversation?
May destination accept placement?
```

Example: Kit public; blocked Ana hidden; Maya public/authorized visible; conversation closed disables comment; revoked redistribution disables repost; saving Kit’s words may remain. No single is_public shortcut.

### 12.7. Supabase

RLS/grants on every exposed table; test real user/signed-out reads and writes, not only privileged server calls. Views may bypass RLS; supported Postgres uses security_invoker=true, otherwise keep unsafe views unexposed. Service keys stay server-side. [Supabase RLS][supabase-rls]

- Prefer invoker functions.
- Narrow privileged helpers; fixed search_path and qualified names.
- Derive actor from authenticated session, never trust browser actor_id.
- Revoke unnecessary execution grants.
- Server-side cycle/lineage validation, idempotency and limits.

Storage:

- Private buckets for sensitive user content.
- Read authorization against current subject.
- No permanent public snapshot URLs.
- Authenticated/proxied reads where immediate revocation matters.
- Short-lived signed URLs only with acknowledged expiry residual.

Public downloads bypass policies; signed URLs remain valid to expiry. Changing database RLS does not recall an issued signed URL. [Supabase Storage][supabase-storage]

### 12.8. Blocks and mutes

Filter every contribution/asset. Blocked distributor cannot qualify item; another can. Blocked middle hides contribution, not unrelated permitted root. Blocked root cannot leak through snapshot. Source blocks actor → revoke embeds/events. Mute distributor suppresses events; mute middle can Show occurrence. Mutes do not grant/revoke publication. Root integrity never overrides access.

### 12.9. Remediation and caches

Monotonic safety revision. Quarantine denies reads immediately; old-revision jobs cannot republish; invalidate JSON, generated files, search and metadata; check descendants; restore ledger before accessibility. Audit only IDs/times/outcomes, not raw secrets. External copies/downloads cannot be recalled.

### 12.10. Ship without rewrite

Foundations from first stage: subject registry, authored source relationships, exact IDs, root pointers, current authorization, governed snapshots, idempotency, canonical reply anchors.

Can wait: own example, pictures, both destinations, deep expansion, sample reposts, part/build reader, advanced caches. Do not defer structural access/withdrawal decisions as polish.

## 13. Build order

| Stage | Independently useful delivery | Tests |
|---|---|---|
| 1. Foundation | Stable subjects, resolver, state/access, safe snapshots | Public/private/blocked/deleted matrix; no draft leak; renumbering |
| 2. Plain followers | Exact-preview composer, undo, profile, Following | Active uniqueness; timeout; anti-bump |
| 3. Authored | Words/address/source conversation/shallow nesting | Cases 2–7, action ownership, edits/deletion |
| 4. Viewer targets | All eight existing viewers | Visible ID matches stored target; no stale transition |
| 5. Session reader | Continuous reading, explicit navigation, per-step repost | 3/80 steps, keyboard/screen reader, long output, loading |
| 6. Spaces | Kind/title, placement moderation, lists | Membership/privacy, one conversation, Answered |
| 7. Source controls | Lists/grouped Activity/opt-out/detach | 200 events; downstream revocation; no private-count leak |
| 8. Rich content | Pictures/own example/both placements | Alt text, checks, order/audience intersection |
| 9. Optimization | Batched reads/caches/content-visibility | Phone traces, query plans, accessibility regression |

Before launch exercise: mocking beginner; legitimate correction; leaked key after many reposts; blocked middle; private attachment/public composer; simultaneous publish; source changes before commit. Happy-path demo is insufficient.

## 14. What to leave out

1. Instant feed publication: exact preview earns confirmation.
2. Arbitrary excerpt reposts at launch: range/context/remediation complexity.
3. Recursive inset cards: destroys phone width.
4. Entire trail on every card: preserve on demand.
5. Separate repost discussion databases: scatter corrections/help.
6. Popularity sorting/milestones: violate chronological non-game model.
7. Auto-publication on Save/Rebuild: publication intentional.
8. Bulk/scheduled repost campaigns: spam and operating cost.
9. Multiple destination spaces initially: many audience/moderator intersections.
10. Public redistribution of private sources: wrapper cannot widen audience.
11. Inline execution on scroll: no arbitrary runtime triggering.
12. Permanent public snapshots: defeat withdrawal.
13. Generated summaries passed off as capture: real excerpts suffice.
14. Second step-card language: reuse real tile.
15. Proof-of-reading indicators: opening/scrolling is not comprehension.
16. Retired reblog objects: assumptions mismatch stable pieces, access-aware snapshots and canonical conversations.

## 15. Questions only the owner can answer

These are policy confirmations, not deferred interaction design. Recommendations stand unless owner chooses otherwise.

| Decision | Recommendation | If otherwise |
|---|---|---|
| Redistribution grant versus reuse | Explicit plain distribution permission, separate authored controls | Ambiguous consent undermines moderation/detachment |
| Disable plain reposts per public item? | Not initially; blocks and safety withdrawal plus authored opt-out | Many more states across all viewers |
| Private spaces at launch? | Respect model; no outward source reposts | Audience translation becomes larger policy task |
| Conversations after work deletion? | Permitted discussion under tombstone unless safety/removal policy requires more | All-delete erases others’ help; unbounded retention hurts trust |
| Private reports moderator access? | Only reported content/context, restricted logged access | Otherwise no safe investigation |
| Draft/log/backup retention? | Publish concrete periods; no raw routine logs | Secret-removal promises unevaluable |
| Rate limits? | Conservative defaults, review false positives | Unlimited distribution becomes spam stress test |
| Image upload launch requirement? | No; text/source first, then safe/alt-text flow | Higher remediation/review scope |
| Beginner mistakes repostable? | Yes with anti-harassment/detachment, not blanket criticism ban | Ban suppresses correction; no controls invites targeting |
| Native scope? | Shared backend/routes/semantics | Divergent clients create inconsistent access/targets |

Approve short publication/moderation policy before announcement.

## 16. Sources

Checked during research on 24 December 2026. A check date is not a guarantee of identical behavior across all clients. Historical sources are marked. The design is a recommendation, not a claim that research proves every chosen interaction or numerical limit optimal.

### Product baseline

The supplied OpenBuilds research brief: object hierarchy, existing addresses, live/snapshot behavior, chronological feeds, shared viewers, visual constraints and requested cases. Original attachment: `pasted_text_1798119153.txt`.

### Reposting and controls

- [X: How to Repost][x-how] — menu, quotes, self-repost, undo/delete.
- [X: Repost FAQs][x-faq] — attribution, protection, lists/notifications, source removal and per-account suppression. Not complete arbitrary-nesting/dedup documentation.
- [X: For You recommendations][x-timeline] — ranked For You versus chronological Following.
- [X: Control your experience][x-block] — public visibility versus blocked engagement.
- [Meta: Personalized Threads controls][threads-meta] — March 2025 announcement, October update.
- [Threads earlier rollout reporting][threads-earlier] — historical quote-control set.
- [Bluesky: Anti-toxicity features][bsky-detach] — August 2024 detachment/public protocol data.
- [Bluesky: September 2025 update][bsky-sept] and [October progress][bsky-oct] — continued controls.
- [Mastodon 4.5][masto-release], [user quoting docs][masto-user], [developer docs][masto-dev] — consent, revocation, source state, blocks/notifications.

### Chains, excerpts and work

- [Tumblr 2015 redesign: TechCrunch][tumblr-tc] and [The Verge][tumblr-verge] — historical, not current full deletion audit.
- [Substack restacks][substack-restack] and [source-side discussion][substack-discussion].
- [LinkedIn reposting][linkedin] — including authored repost-of-repost.
- [Reddit reposting][reddit-repost], [outward reposting][reddit-out], [settings][reddit-settings], [older crossposting help][reddit-old] — nomenclature varies.
- [TikTok repost][tiktok-repost].
- [SoundCloud reposts][soundcloud-repost] and [sharing][soundcloud-share].
- [Pinterest saving][pinterest] — not proof of feed-repost model.
- [Are.na connections][arena-connections], [blocks][arena-blocks], [care/context trails][arena-care].

### Reuse versus distribution

- [GitHub fork instructions][github-fork] and [fork reference][github-forks].
- [Figma Community duplication][figma-duplicate] and [Make remix][figma-remix].
- [CodePen current forking][codepen-new] and [older forks docs][codepen-old].
- [Replit remix][replit].
- [Hugging Face duplication][hf-spaces] and [Collections][hf-collections].
- [Observable forks][observable-fork] and [notebooks/collections][observable-notebooks].
- [Kaggle notebooks][kaggle], [Copy & Edit teaching][kaggle-copy], [first-party discussion][kaggle-discussion].

Reviewed documentation did not establish a true unchanged feed-repost for every reusable-work platform; absence in reviewed sources is not proof no feature exists.

### Abuse and reading friction

- [Parliament research submission][abuse-parliament] — amplifier/swarming case study, not universal causal estimate.
- [PLOS-hosted synthesis][abuse-plos] — mixed incivility findings and swarming harms.
- [Nieman Lab][read-nieman] and [TechCrunch][read-tc] — contemporary reporting of Twitter’s historical company-reported read-before-retweet experiment, not evidence of comprehension.

### Readers and accessibility

- [Apple Books][apple-books], [Scroll theme][apple-scroll], [continuous fixed-layout guide][apple-vertical].
- [Adobe mobile viewing modes][adobe-view].
- [Safari Reader][safari-reader].
- [TikTok Photo Mode launch][tiktok-photo] — historical.
- [Stories navigation: Animoto][stories-animoto] and [PCMag][stories-pcmag] — comparative guides, not current first-party contract.
- [WAI modal pattern][wai-dialog] and [W3C reflow][wai-reflow].
- [MDN content-visibility][mdn-visibility] and [web.dev][webdev-visibility].

### Implementation

- [Supabase RLS][supabase-rls] — policies, grants, privileged keys, views.
- [Supabase Storage access][supabase-storage] — public/private policy differences, signed URL lifetime.
- [PostgreSQL isolation][postgres-isolation] — transaction snapshots, not persistent application feed state.

### Conclusion

Distribute stable references, preserve authored contributions without shrinking the work recursively, keep replies in source conversations, and treat whole-session reading as a document mode rather than a swipe feed. Begin implementation with exact identity, current authorization and revocable snapshots; stage everything else around those foundations.

[x-how]: https://help.x.com/en/using-x/how-to-repost
[x-faq]: https://help.x.com/en/using-x/repost-faqs
[x-timeline]: https://help.x.com/en/resources/recommender-systems/for-you-home-timeline-recommendations
[x-block]: https://help.x.com/en/safety-and-security/control-your-x-experience
[threads-meta]: https://about.fb.com/news/2025/03/new-threads-features-more-personalized-experience-you-control/
[threads-earlier]: https://www.engadget.com/threads-now-lets-you-control-who-can-quote-your-posts-184754374.html
[bsky-detach]: https://bsky.social/about/blog/08-28-2024-anti-toxicity-features
[bsky-sept]: https://bsky.social/about/blog/09-19-2025-building-healthier-social-media
[bsky-oct]: https://bsky.social/about/blog/10-31-2025-building-healthier-social-media-update
[masto-release]: https://blog.joinmastodon.org/2025/11/mastodon-4.5/
[masto-user]: https://docs.joinmastodon.org/user/quote-posts/
[masto-dev]: https://docs.joinmastodon.org/client/quotes/
[tumblr-tc]: https://techcrunch.com/2015/09/02/tumblr-finally-makes-reblogs-more-readable-especially-on-mobile-devices/
[tumblr-verge]: https://www.theverge.com/2015/9/3/9258925/tumblr-reblogs-redesign-mobile
[substack-restack]: https://support.substack.com/hc/en-us/articles/14671398684308-What-is-a-restack-on-Substack-Notes
[substack-discussion]: https://support.substack.com/hc/en-us/articles/30285743283860-What-happens-when-someone-restacks-my-post
[linkedin]: https://www.linkedin.com/help/linkedin/answer/a525047
[reddit-repost]: https://support.reddithelp.com/hc/en-us/articles/15484442458900-How-to-repost-fka-crosspost-or-share-content-into-your-community
[reddit-out]: https://support.reddithelp.com/hc/en-us/articles/15484385684628-How-to-repost-fka-crosspost-your-community-s-content-to-other-communities
[reddit-settings]: https://support.reddithelp.com/hc/en-us/articles/15484546290068-Community-settings
[reddit-old]: https://support.reddithelp.com/hc/en-us/articles/4835584113684-What-is-Crossposting
[tiktok-repost]: https://support.tiktok.com/en/using-tiktok/exploring-videos/repost
[soundcloud-repost]: https://help.soundcloud.com/hc/en-us/articles/115003567488-Repost-Tracks-Playlists
[soundcloud-share]: https://help.soundcloud.com/hc/en-us/articles/115003452667-Sharing-a-public-track-or-playlist-within-SoundCloud
[pinterest]: https://help.pinterest.com/en-gb/article/add-pins-from-the-web
[arena-connections]: https://help.are.na/docs/getting-started/connections
[arena-blocks]: https://help.are.na/docs/getting-started/blocks
[arena-care]: https://help.are.na/docs/guides/handling-blocks-with-care
[github-fork]: https://docs.github.com/articles/fork-a-repo
[github-forks]: https://docs.github.com/en/pull-requests/reference/forks
[figma-duplicate]: https://help.figma.com/hc/en-us/articles/360038510873-Duplicate-Community-files
[figma-remix]: https://help.figma.com/hc/en-us/articles/33681473825303-Remix-a-functional-prototype-or-web-app
[codepen-new]: https://blog.codepen.io/docs/pens/forking/
[codepen-old]: https://blog.codepen.io/documentation/forks/
[replit]: https://docs.replit.com/features/projects-and-artifacts/remix-an-app
[hf-spaces]: https://huggingface.co/docs/hub/en/spaces-more-ways-to-create
[hf-collections]: https://huggingface.co/docs/hub/en/collections
[observable-fork]: https://observablehq.github.io/documentation/notebooks/forking
[observable-notebooks]: https://observablehq.github.io/documentation/notebooks/
[kaggle]: https://www.kaggle.com/docs/notebooks
[kaggle-copy]: https://course.fast.ai/Resources/kaggle.html
[kaggle-discussion]: https://www.kaggle.com/getting-started/311742
[abuse-parliament]: https://committees.parliament.uk/writtenevidence/139290/html/
[abuse-plos]: https://absolutelymaybe.plos.org/2023/01/12/quote-tweeting-over-30-studies-dispel-some-myths/
[read-nieman]: https://www.niemanlab.org/2020/09/following-successful-experiments-twitter-will-prompt-all-users-to-read-the-articles-theyre-about-to-retweet/
[read-tc]: https://techcrunch.com/2020/09/24/twitter-read-before-retweet/
[apple-books]: https://support.apple.com/guide/iphone/read-books-iphc1af7c57/ios
[apple-scroll]: https://help.apple.com/itc/booksassetguide/en.lproj/itccf6b30e09.html
[apple-vertical]: https://help.apple.com/itc/booksassetguide/en.lproj/itc56959c420.html
[adobe-view]: https://helpx.adobe.com/acrobat/mobile/view-manage-files/viewing-modes.html
[safari-reader]: https://support.apple.com/guide/iphone/hide-distractions-when-reading-iphdc30e3b86/ios
[stories-animoto]: https://animoto.com/blog/video-marketing/instagram-stories-getting-started-guide
[stories-pcmag]: https://www.pcmag.com/how-to/instagram-stories-101-how-to-watch-and-create-your-own
[wai-dialog]: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
[wai-reflow]: https://www.w3.org/WAI/WCAG21/Understanding/reflow.html
[mdn-visibility]: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/content-visibility
[webdev-visibility]: https://web.dev/articles/content-visibility
[supabase-rls]: https://supabase.com/docs/guides/database/postgres/row-level-security
[supabase-storage]: https://supabase.com/docs/guides/storage/security/access-control
[postgres-isolation]: https://www.postgresql.org/docs/current/transaction-iso.html
[tiktok-photo]: https://newsroom.tiktok.com/editing-tools?lang=en
