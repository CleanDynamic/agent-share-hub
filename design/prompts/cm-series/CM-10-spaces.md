# CM-10: spaces

Branch `cm-10-spaces`. Pull request title: **CM-10 spaces that say who runs them and what they're for**.

Decisions 7 to 10. Match `09-proposed-space.jpg` and `10-proposed-find-spaces.jpg`.

## Part 0

Plan file. Record:
- `spaces`, `space_members` and their roles;
- `who_can_post` and `invited`;
- `SpaceView.tsx`, `SpaceWindow.tsx` ("Make a space"), pinning and hiding;
- `viewer_can_post_in`;
- how reporting works today (`content_reports`).

## Part 1: the columns

Write `supabase/migrations/<timestamp>_cm10_spaces.sql`. It adds:
- a `runner` role beside `member` and `moderator`. At least one runner per space; the creator becomes the first;
- on `spaces`:
  - `purpose_examples` (text[]);
  - `not_for` (text);
  - `space_info`: up to three lines and links, in place of pinned posts;
- `space_proposals`:
  - name, purpose, two example posts, the proposed runners and the proposer;
  - status `open`, `opened` or `declined`, with a reason;
- `space_handovers`: the old runner, the new runner and the time;
- the four starting spaces from the reference README, with their purposes and examples, and their runners left for Miles to set.

It also lets moderators move a post to another space with a reason, leaving a redirect.

Never apply it.

## Part 2: a space

- **Head:**
  - "Run by @a and @b" replaces "Made by". "Created by" moves to About;
  - Start a post.
- **Tabs:** Posts, Shared work, About.
  - Shared work lists the space's posts' pieces, as CM-07 does for a post.
  - About holds the purpose, examples, rules, created by and the date, and the roles written out (Decision 9).
- **"Space information"** sits above the posts, in the control fill:
  - up to three lines (a "Start here" link, the rules in a line, what doesn't belong);
  - "Notifications: off" as a text link (joining doesn't notify).
- **Posts** are newest first, by when posted.
- **Joining** isn't needed to reply in a space anyone can post in.

## Part 3: roles

| Role | Can |
| --- | --- |
| Moderators | Hide a post, reply or attachment with a reason; move a post with a reason; edit Space information |
| Runners | Everything moderators can, plus edit purpose and rules, appoint moderators, and hand over to another member (recorded) |
| Site admins | See spaces with no runner and reassign them; handle appeals |

Settings show only to the roles that can change them. Moderators no longer see a read-only copy.

## Part 4: Find spaces and Propose a space

- "Make a space" becomes "Find spaces" on the landing page's left column. It opens a window in the WD recipe:
  - a search over name and purpose;
  - A to Z or Newest;
  - each space with its name, Join, purpose, examples and "Run by".
  - No member or post counts.
- "Propose a space" is the footer action. It asks for:
  - the name;
  - what it's for;
  - two example posts;
  - who will run it;
  - which existing spaces are closest.
- A proposal is reviewed by site admins. Until then it is visible only to its proposer. When opened, its proposer and named runners are its runners.
- Instant creation goes for public spaces.

## Part 5: Report this work

- Every attached piece's menu gains "Report this work". The report names:
  - the piece and its snapshot;
  - the reason: private data, a key, ownership, abuse or dangerous material.
- Before a moderator hides a piece, the moderation view shows where else the same snapshot appears.
- Hiding a piece hides it everywhere the site shows that snapshot. It never deletes another person's published build.
- A hidden item reads "Hidden by a moderator. Reason: <reason>." with "Ask for a review" for its author.

## Checks

- **Unit tests:**
  - a space keeps a runner;
  - handover is recorded;
  - a moved post redirects;
  - Report this work names the snapshot;
  - hiding a post removes its pieces from Shared work and search;
  - no counts in Find spaces.
- **Playwright:** take the space and Find spaces beside the reference at 1440 and 390.
