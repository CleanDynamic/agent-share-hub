# Series CM-00 to CM-11: the community, from a request to a credited change

This series makes OpenBuilds' community side do one job:
- someone brings a building problem;
- people help with words and with work;
- the help travels back into what they're making, with credit.

The loop has five moves:
1. **Ask:** a clear request with the relevant piece attached.
2. **Reply:** a person explains, and can attach a step, session or build.
3. **Compare:** a suggested edit beside the step it came from.
4. **Use:** Use this in a draft, with the source credited on the step.
5. **Answered:** the starter says what helped. Replies stay in time order.

Today the code works against that:
- **Posts and replies can be disliked and rated 1 to 5.** These are per-space options (`SpaceReaction` in `src/lib/openbuilds/types.ts`, `ReactionRow.tsx`).
- **Spaces can sort by "Most replied first"** (`spaceModel.ts`, `SpaceWindow.tsx`).
- **Counts that rank:**
  - the post page's side panel shows a member count;
  - the landing page shows "busy spaces" by members, and "3 spaces".
- **Money is still in the schema:** `openbuild_posts.reward_gbp`, `closes_at` and `spaces.rewards_allowed`.
- **Still open is a second state beside Answered** (`still_open`).
  - A step, session or part marked still open is posted automatically when its build is published (`src/lib/openbuilds/stillOpen.ts`).
  - The Still open filter means "not marked answered", which is true of most discussions.
- **No title field.** A post's first line becomes its heading (`NewPostWindow.tsx`). Nothing says what kind of post it is.
- **The Wall shows whole builds only,** and shows a live draft with "updated 20m ago" (`PostWall.tsx`).
- **Line up steps matches builds by step number:** a column per number (`LineUpSteps.tsx`).
- **A step written in a reply is saved to Drafts** to hold it (`makeReplyDraft` in `replyDraft.ts`).
- **Nothing is scanned for keys before it is public.** `posts.ts` and `sendPost.ts` call no redaction.

The reference is `design/reference/community/`:
- its pictures are the target;
- its README holds the measures and the sample community they show;
- `research/community-report.md` is the report behind it (Perplexity, 16 December 2026).

This file is `design/prompts/cm-series/README.md`. Every prompt sits beside it as `CM-nn-<name>.md`.

Every prompt reads these first:
- this file;
- `design/reference/community/README.md`;
- `design/prompts/cs-series/CONNECTIVITY.md`;
- `design/prompts/wd-series/README.md`, for the window recipe.

## When it runs

- **Any time after CS-16.** It builds on:
  - CS-05's piece menu;
  - CS-07's comments that carry work and suggestions (`post_attachments.snapshot`, `used_at`, `used_by`);
  - CS-08's Use this (`use_post_suggestion`);
  - CS-10's post pieces and `set_post_answered`.
- **The migrations CS-07, CS-08 and CS-10 wrote** must be applied before the parts that read them are switched on.
  - Part 0 of every prompt checks whether they are live, the way `storage.ts` in `src/lib/classify/` checks for a missing column.
  - Until they are live, the feature stays off and says nothing.

## How every prompt works

As the RT series README says (`design/prompts/rt-series/README.md`, "How every prompt works"), with these differences:
- branches are `cm-nn-<name>`;
- plan files go in `design/audits/cm/`;
- walks go under `e2e/community/`.

These prompts were written against main at `5031b0097` (16 December 2026). Where the code differs, follow the code and list the difference.

## House rules

As the RT series README says, plus:
- **Nothing ranks.**
  - Posts, replies, spaces and people are ordered by time or by name, never by likes, replies, members or activity.
  - The only counts shown are CONNECTIVITY.md's: comments, suggestions, rebuilds, saves, likes, followers. Replies, as a count on a post, is added here.
  - No "popular", "busy", "top" or "helpful this week".
- **Answered is the only state.** It is set and undone by the person who started the post. Nobody else can set it, and no reply is marked best or correct.
- **Words and work together.** Every place that takes work also takes words. A reply that is only a link or only an attachment is allowed, but the box asks for a line about it.
- **Small pieces count.** Anywhere a build can be shared, a step, a session or a part can be too.
- **Drafts are shared as snapshots.**
  - A piece from a draft is copied when it is shared, and dated: "Shared from a draft on 16 Dec".
  - A live draft is never shown to anyone else.
  - Published work is linked live, as CONNECTIVITY.md says. Quotes and suggestions keep their snapshot.
- **Checked before anyone sees it.** Post and reply text, attached snapshots and files pass the redaction in `supabase/functions/_shared/redact/` before they are public.
  - The author sees their post at once, marked "Checking".
  - Others see it once the check passes.
  - If it fails, the window returns with everything kept, and says what was found, by name only.
- **The step windows' recipe.** Every window this series draws uses the WD shell and its pieces (`modalRecipes.tsx`). The reference README lists the measures.
- **The site's words.** A post is never a "topic" on screen. Internal names (`openbuild_posts`, `topic` in URLs) may stay, so long as old addresses keep working.

## Order

| Prompt | What it does | Migration |
| --- | --- | --- |
| CM-00 | Foundation: audit, the words, the sample community, the walk | no |
| CM-01 | Nothing ranks: dislikes, ratings, Most replied, member counts and the reward columns go | written, not applied |
| CM-02 | Checked before anyone sees it | no |
| CM-03 | Kinds and titles: Start a post | written, not applied |
| CM-04 | Requests for help replace Still open | written, not applied |
| CM-05 | Answered says what helped | written, not applied |
| CM-06 | The reply box: Attach work, Add a step, Build a reply | written, not applied |
| CM-07 | Shared work replaces the Wall | no |
| CM-08 | Compare replaces Line up steps | no |
| CM-09 | Your threads, waiting for a first reply, and notifications | written, not applied |
| CM-10 | Spaces: run by, space information, find and propose, roles, reporting work | written, not applied |
| CM-11 | Words, cleanup and the walk | no |

CM-01 and CM-02 run first and in order. CM-03 to CM-06 run in order. CM-07 and CM-08 can run in parallel after CM-06. CM-09 and CM-10 can run in parallel after CM-05.

## Decisions

1. **Four kinds of post.** Each changes what the window asks and whether Answered is offered:

   | Kind | For | Asks | Answered |
   | --- | --- | --- | --- |
   | Ask for help | Getting unstuck on something you're making | What you're trying to do and where you're stuck; what you tried (optional) | Yes |
   | Request a build | An example, or someone to build it | What you need, constraints, what you have | Yes |
   | Ask for feedback | Critique on work you share | A specific question, and the work | Yes |
   | Discuss | Comparing approaches, news, ideas | Your text; options and sources if any | No |

   - Prompts, models, harness bugs, news, LoRAs and papers are subjects, not kinds. They are tags from the CL register.
   - "What have you tried?" is never required. "I don't know where to start" is a good answer.
2. **Requests for help replace Still open.**
   - A builder chooses "Ask for help with this piece" from the piece menu. It opens Start a post with the piece attached, and they review the post before it posts.
   - Nothing is posted automatically when a build is published.
   - The piece links to its post: "Help requested for this step".
   - Requests for help is a list of posts of the three answerable kinds. Not answered is a filter inside it.
3. **The starter's note.** Marking a post answered asks "What helped?":
   - the starter may pick replies, add a note, or neither;
   - readers see "<Name> marked this answered", the note, and links to the replies they chose, above replies that stay in time order;
   - undoing keeps the note's history.
4. **Shared work replaces the Wall.**
   - Every piece shared in a post or its replies, of every size, in the order it was first shared.
   - The same piece and snapshot shared twice show once, linked to both replies.
5. **Compare starts with one pair.**
   - A suggested edit beside the step it came from, matched by its recorded origin (the suggestion's target and `source_ref`), never by position.
   - Line up steps goes. Comparing many builds waits until correspondence is recorded and people ask for it.
6. **A reply owns its step.** "Add a step" writes a step into the reply as a snapshot attachment. No draft is made to hold it. "Save to a draft" is a separate, optional action.
7. **Choices made for this series.** The report left these four open; each can change before a prompt runs.
   - **The name stays OpenBuilds** for the community side.
   - **Published work stays linked live.** Only drafts, quotes and suggestions are snapshots. Pinning every link to a version needs build versions, which is out of scope.
   - **First replies are everyone's.** "Waiting for a first reply" is a public list, oldest first. It is not a staff queue.
   - **New spaces are proposed,** with a named person to run them, in place of instant creation.
8. **Four starting spaces:**
   - Apps and coding;
   - Models and machine learning;
   - Agents and automation;
   - Creative and everyday work.

   Their purposes and examples are in the reference README. Seeding them is a migration for Miles to apply. If there aren't people to run four, seed fewer.
9. **Roles are written out, never badges.**
   - **Members** post, reply and report.
   - **Moderators** hide with a reason, move a post, and keep the space information.
   - **People who run a space** keep its purpose and rules, appoint moderators, and can hand it over.
   - **Site admins** handle appeals and spaces nobody runs.
10. **AI-made work is welcome. Unreviewed AI replies are not.**
    - The person posting is responsible for what they post.
    - A reply mostly written by a model says so.
    - No automated answering, and no bulk replies.
    - This is policy text in the space information and the site's rules, not a detector.
11. **Out of scope for now:**
    - comparing many builds;
    - live replies (a "New replies" notice instead);
    - private spaces;
    - email digests beyond opt-in;
    - measuring (private, later, and never shown as a score).

## Words this series changes

Add these to CONNECTIVITY.md in CM-00.

| Today | Becomes |
| --- | --- |
| Still open (filter) | Requests for help, with Not answered |
| Still open (on a piece) | Help requested for this step (session, part) |
| Thread (the switch) | Replies |
| Wall | Shared work |
| Line up steps | Compare |
| Your spaces / Everyone | My spaces / All posts |
| Post (the button) | Start a post |
| Post here | Start a post |
| Make a space | Find spaces, and Propose a space |
| Made by | Run by (Created by stays in About) |
| Busy spaces | (removed) |
| Reply with a build | Build a reply |
| Make a step tile | Add a step |
| Add image or file | Add a file |
| Discussed in n posts | Discussions about this build |
| Built something for this? | Have a step, session or build to share? |

New words: the four kinds, Your threads, Waiting for a first reply, Space information, Shared from a draft on <date>, Suggested edit, What helped?, Report this work.
