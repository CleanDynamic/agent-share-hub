# Reposts, threads and whole sessions

The reference for the RP series (`design/prompts/rp-series/`). It holds the decisions, the stored shapes, the feed's rules, the words, the states and the pictures.

- `pictures/`: the target, 25 screens at 390 (`-phone`) and 1440 (`-desktop`). They are a working prototype drawn with the site's own components, not mockups. `02` and `16` are the light theme.
- `source/rp/`: the prototype's own code, as text. `cards.tsx` is the cards and threads, `window.tsx` the repost window, `work.tsx` attached work and an opened copy, `post.tsx` the post page, `session.tsx` the whole session, `app.tsx` the feed and the states.
- `source/site-files.patch.txt`: what the prototype changed in site files. Take the drawing from it (icons, rows, viewer bars). **Do not copy the data changes in it**: early returns in `attachable.ts`, `attachLabels.ts`, `savedItems.ts` and `comments.ts`, the module-level `pending`, and imports from `rp/` are stand-ins for the database.
- `research/00-brief.md` and `research/01-reposting-and-session-viewers.md`: the brief sent to Perplexity and its report. Where the report and this README differ, this README wins.

## Pictures

| Picture | Shows |
| --- | --- |
| `01-feed`, `02-feed-light` | Following: a reposted build, a thread, words over a step, a reposted step, words over a session, a reposted request, a reposted rebuild |
| `03`, `04`, `05-stacking-*` | The same step, session and build passed on five ways |
| `06-window` to `10-window-leave` | The repost window, what is reposted, who it goes to, leaving with words written |
| `11-thread-writing`, `12-attach-menu` | A repost with a second post, and Attach work open on a draft |
| `13-thread-open-in-feed`, `14-thread-add-later` | The thread unfolded in the feed, and adding to it on its page |
| `15-thread-page`, `16-thread-page-light` | The thread's page with replies, one carrying a session from a draft |
| `17-reply-with-draft-step`, `18-copy-open` | A reply being written with a draft step, and a shared session opened |
| `19-repost-one-post` | One post of a thread, reposted |
| `20-step-viewer` | Repost in the step viewer, "Session 3" as a link, Attach work in the comment box |
| `21-session-top` to `24-session-end` | A whole session in the viewer: the scroll, the jump list, one step's comments, the end |
| `25-states` | Changed since, Step removed, Removed by the builder, Post removed, Post from someone you blocked |

Where a picture's sample words and this README disagree, this README wins. The site as built is beside each picture in `design/audits/rp/rp-10/`.

## Decisions

1. **One window, no menu first.** Every Repost button opens the repost window. Left empty it is a plain repost. With words, work or a second post, it is a post.
2. **Two icons that can't be confused.** Repost takes the phone's two-arrow drawing. Rebuild becomes a branch (the prototype's `rebuild`, from `lineage`). They change everywhere in one go.
3. **The action rows.** Build or rebuild: Comment, Repost, Like, Save. Session or step: Comment, Repost, Copy, Save. Post: Reply, Repost, Like, Save. In the step viewer: Comment, Repost, Suggest an edit, Copy, Save.
4. **Rebuild leaves the row.** It is first in the card's `...` menu, and its count is on the build line ("3 rebuilds"). The build page keeps its own Rebuild button. In the step viewer, Rebuild from here is in the `...` menu.
5. **A repost with words is a post in no space.** It uses the post page, the check for keys, likes, replies, mentions, hiding and reports that posts have. `openbuild_posts.is_repost` marks it.
6. **Plain reposts show in Following and on the reposter's profile only.** Reposts with words show in both feeds.
7. **One original, full width.** A card shows the newest words, one earlier person's words, "1 earlier post" for anything older, and one original tile. No boxes inside boxes.
8. **The original never grows.** Reposting a repost of a step keeps that step as the original. It never becomes the build.
9. **Replies go to the person who wrote the words.** Replies to a plain repost go to the original. Replies under words about a request for help go to that request.
10. **Builders can't turn off reposts with words.** The composer's "Others can start posts from this build" (`builds.allow_as_post_source`) keeps its present meaning, posts in spaces, and does not apply to reposts. A builder can take their work out of one post ("Remove my work from this post", in that post's own menu), or block the person.
11. **Comments can't be reposted.** They keep Copy link.
12. **Your own work goes with your words.** Whole sessions, steps, or one tile inside a step ("Step 2.1"), from a draft or a posted build. In reposts, each post of a thread, replies, and comments on a build, session or step. A comment takes a build, a session or a step, not a part. All use the reply box's Attach work menu (`AttachWorkContent`).
13. **Work from a draft is a copy.** It is taken when it is posted, the draft stays private, and the box says so first. Later edits, or deleting the draft, change nothing already shared.
14. **Threads.** Up to 10 posts (`MAX_THREAD_POSTS`), by one person. Each post holds its own words and work and can be liked, replied to and reposted. In the feed a thread is one card with one action row. Adding to it later never moves it.
15. **A whole session is read by scrolling.** No swipe closes it or changes session. Close, Previous session and Next session are buttons. The step viewer keeps its swiping.
16. **The panel stays on the session** while it scrolls. Pressing Comment on a step switches it to that step, with a way back.
17. **The old reblog code is not this.** `src/lib/reblog/`, `src/components/reblog/`, `reblogs` and `reblog_likes` belong to the retired `content_items` pages. Don't reuse, extend or remove them. Nothing new is called reblog.

**Not in this series:** Activity rows for reposts, lists of who reposted, link previews, search, Library, turning on Repost in viewers that don't exist yet, reposting a picture, file, part or output. Decisions 3 and 7 leave room for them.

## Stored shapes

All of it is in RP-02's five migrations (`supabase/migrations/20270115120000` to `20270115120400`), applied on 25 December 2026. `repostsLive()` asks once whether they answer, and a database without them shows the site as it was before the series.

```
reposts                                  -- plain reposts only
  id, user_id, target_kind ('build' | 'session' | 'step' | 'post'),
  build_id, session_key, node_id, post_id,          -- the columns its kind needs, and no others
  target_key text generated,                        -- one text key per thing
  created_at, first_at, undone_at
  unique (user_id, target_key)                      -- one row per person per thing, undone and brought back

openbuild_posts  +  is_repost boolean not null default false   -- a root only
                 +  thread_position smallint null              -- 2 to 10, on the later posts of a thread
                 +  client_id uuid null, unique (author_id, client_id)   -- a retry never posts twice
                 +  deleted_at timestamptz null

step_copies                              -- a step's copy, made by the edge function copy-step from the step itself
  node_id, stamp, snapshot, made_at                 -- the database takes it from here when a step is reposted with words. No browser reads or writes it

post_attachments +  kind 'post', with ref_post_id uuid null (ON DELETE SET NULL)
                 +  role 'original' | 'earlier' | 'own'        -- null on attachments that exist today
                 +  removed 'step' | 'session' | 'build' | 'builder' | null
                 +  seen_steps int null                        -- a session's step count when it was reposted
                 +  site_hidden boolean null                   -- while hidden: by a site admin, or by a space moderator

site_hidden_steps                        -- steps a site admin has hidden: node_id, hidden_by, hidden_at

build_comment_work                       -- the writer's own pieces on a build's comment
  comment_id, position, kind ('build' | 'session' | 'step'), build_id, session_key, node_id, snapshot,
  removed 'step' | 'session' | 'build' | null       -- a builder can't take work out of a comment
```

`post_attachments` names `openbuild_posts` twice now, by `post_id` and by `ref_post_id`. A read that embeds one in the other has to say which it means, or it is refused: `WORK_OF_POST` in `src/lib/openbuilds/workOfPost.ts` is the post's own work, and every read uses it.

- **A thread's later posts are children of the first**, `parent_id` the first post's id, by the same author, with `thread_position` set. Every reader that means "a reply" adds `thread_position IS NULL`: the reply count, reply groups in the feed, reply notifications, follows, the profile's Replies.
- **What a repost with words carries**, in order: the post it answers if there is one (`role 'earlier'`, kind `post`), the original (`role 'original'`), then the writer's own pieces (`role 'own'`). The older words are read by walking `earlier`, at most ten back. The original is always one read away.
- **A step in a repost with words keeps a copy**, so the words still make sense after an edit. **The server makes that copy, never the browser**: it is someone else's work under someone else's name, and a copy from the browser could be changed. Sessions and builds are always shown live.
- **Counts:** a thing's repost count is plain reposts that stand, plus posts that carry it as their original and stand. A repost is not a use: "Used in" leaves out what is reposted, and counts a step someone attaches as their own work.
- **Hiding:** a site admin who hides a step hides it in every repost with words too, plain reposts of it stop showing, and it can't be reposted. Only a site admin undoes that, and the reposts come back. A space moderator's hide reaches nothing in a repost. The build isn't touched by either.

## The feed's rules

1. Newest first. A plain repost sits at the time it was reposted. The card keeps the original's own date.
2. One thing, one card. If five people you follow repost a build, it shows once, at the newest repost, with all of them in the line.
3. If the original would be in your Following feed anyway and is less than a day old, a repost only adds the line. No second card, no move.
4. A build, one of its sessions and one of its steps are three things. Each can show.
5. Reposts with words are never merged.
6. Undoing a repost and reposting again within a day keeps the first time (`first_at`).
7. The line replaces the card's reason ("Following"). A card has one reason.
8. Filters: a plain repost follows what it reposts. A repost with words is under Posts.

| What happened | What the card shows |
| --- | --- |
| Tom plainly reposts a build, Ana plainly reposts Tom's | The build, "Ana Reyes and Tom Okafor reposted" |
| Ana adds words from Tom's plain repost | Ana's words over the build. Tom isn't named |
| Tom plainly reposts Priya's words | Priya's card, whole, "Tom Okafor reposted" above |
| Ana adds words to Priya's | Ana, then Priya, then the original |
| Kit adds words to Ana's | Kit, then Ana, "1 earlier post", then the original |

## Words

Added to `design/prompts/cs-series/CONNECTIVITY.md` in RP-00.

| Word | Means |
| --- | --- |
| Repost | Pass on a build, session, step or post, with or without words |
| Thread | Several posts by one person, joined |
| Earlier post | Words further back, under someone's words |
| Attach work | Put your own build, session or step in a post, reply or comment |
| Snapshot | The copy of a draft's piece, with its day |

Every string is in `REPOST_COPY` (`src/lib/reposts/copy.ts`), and the session reader's in `SESSION_VIEWER_COPY`. `src/lib/reposts/words.test.ts` fails on any word in the Out list.

On screen: Repost, Undo repost, Add your words, Add another post, Add to the thread, Attach work, This step, This session, Whole build, Their post, This post, Followers, Post 3 of 3, 1 earlier post, Hide earlier posts, Reposts (a profile's filter), Next post, Delete post, Delete thread, Remove my work from this post, Open step, Open session, Open build, Open rebuild, Open post, End of session, Previous session, Next session, Back to the session. "Tom Okafor reposted", "Tom Okafor and Ana Reyes reposted", "Tom Okafor and 4 others reposted", "You reposted", "Reposted by the builder".

**Out:** reblog, retweet, quote post, share as a synonym for repost, QRT, viral, reach, impressions. "Quote" stays the word for a comment that quotes a piece.

## States

| State | What it says | What happens |
| --- | --- | --- |
| Plain repost done | Reposted · Undo | The arrows take the active colour |
| Repost with words done | Posted · Undo | Undo opens the window with the words and work back in it |
| Pressed again on something reposted | Repost undone. | The plain repost is taken back |
| Leaving with words or work in the window | Keep these words? Keep draft, Discard, Continue writing | |
| Signed out | Sign in to repost | Comes back to the same window |
| Offline or failed | Couldn't repost. Your words are still here. | Trying again never posts twice |
| A key or password found | The post check's own words | Nothing is posted |
| Draft work in the box | Readers get a copy. The rest of your draft stays private. | |
| Step edited later | Changed since · See Step 4 now | The copy stays, the link opens the live step |
| Step edited while the window is open | This step changed. | The tile shows the step as it is now. The words aren't touched |
| Session changed later | 5 steps now | The session is live. The number is the live count; with no count stored there is no line |
| Step, session or build gone | Step removed, Session removed, Build removed | The words stay. A card already on the screen when a step went offers the nearest one |
| The build couldn't be read | Couldn't load this build. Try again | Not the same as gone |
| Builder took the work out | Removed by the builder | The words stay. The builder is asked once first, and it can't be put back in that post |
| Earlier post deleted | Post removed | Its place is kept. Deleting it takes the way to the posts before it too, so "1 earlier post" is only there while the post nearest the newest words stands |
| One post of a thread deleted | Post removed | On the thread's page only, and only while other people's replies are under it. The numbers close up |
| Someone you blocked | Post from someone you blocked. On work: Step, Session or Build from someone you blocked | No name, no way to open it |
| Someone who blocked you | Post unavailable. On work: Step, Session or Build unavailable | Doesn't say why |
| Hidden by a moderator | Post hidden | Can't be reposted |
| Step hidden by a site admin | Step hidden | The words stay. The step can't be reposted, and plain reposts of it don't show |

## Sizes

- **The window:** 600 wide from 768, 48 from the top, in the step windows' frame. Below 768 full screen, Close at the left and Repost at the right of a 60 high bar, the three controls in a bar above the keyboard.
- **What a page of cards reads:** the builds behind reposted steps and sessions are read together, in one request (`src/lib/build/readTogether.ts`), so 20 reposts cost Home two more requests than 20 builds at most. The session reader is its own file, brought by the first press.
- **The feed:** `X_FEED` for every measure. Six lines of the newest words and three of the earlier person's, then cut. The thread's line and squares are `xConnector`'s, as `PostThread` draws them.
- **A step tile in a card:** the site's step tile, its prompt cut at four lines, one line under it for what it was sent and made. Its title wraps to two lines and is never cut.
- **The session reader:** a 760 column; the panel is 400 wide from 768; the bar is 56 high and stays.

## Sample data

The prototype's people and work, for the RP fixture (`source/rp/people.ts`, `data.ts`, `drafts.ts`, `post.tsx`): the inheritance tax calculator build from `e2e/build-page/build.ts` by Amara Bennett, reposted by Tom Okafor, Priya Shah, Ana Reyes and Lee Park, seen by Kit Ward, whose drafts are "Payroll engine for a small charity" (four sessions) and "Rota planner". All of it is made up.
