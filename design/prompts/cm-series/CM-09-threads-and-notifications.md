# CM-09: Your threads, waiting for a first reply, and notifications

Branch `cm-09-threads-and-notifications`. Pull request title: **CM-09 Your threads and notification levels**.

Match the right column of `01-proposed-landing.jpg` and the Notifications section in `03-proposed-post.jpg`.

## Part 0

Plan file. Record:
- `post_view_log` and what it stores;
- `post_mentions`;
- the notification kinds for posts in `rc_notify`, and which events send them;
- the Activity page;
- Home's open-work panel.

## Part 1: the columns

Write `supabase/migrations/<timestamp>_cm09_follow.sql`. It adds `post_follows`, with one row per person per root post:
- `level`: `all`, `direct`, `suggestions` or `muted`;
- `reason`: `started`, `replied`, `followed` or `mentioned`;
- `last_read_at`.

It also:
- adds the RLS that lets people read and change only their own rows;
- writes rows on posting, replying and mentioning, with the defaults in Part 3;
- backfills rows for existing starters and repliers.

Never apply it. Until it is applied, the panel and the control are not drawn.

## Part 2: Your threads

The landing page's right column:
- **"Your threads":**
  - the posts you started, replied to, follow, or were mentioned in;
  - ordered by the latest event you'd hear about;
  - each row: a dot when there are unseen replies, the title at 15/500, "<why> · <age>" at 13 `--label`, then "n new replies · Continue reading" in the accent when there are any;
  - Continue reading opens the post at `last_read_at`.
- **"Notifications"** as a text link at the foot.
- **"Waiting for a first reply"** under it: posts of the three answerable kinds in your spaces with no reply from anyone but the starter, oldest first, each with its kind, space and age.

Home's open-work panel becomes Your threads too.

## Part 3: levels

The post page's side panel gains "Notifications" with four radio rows:
- All replies;
- Replies to me and mentions;
- Suggestions for my work;
- Muted.

Defaults:
- starting a post: All replies;
- replying: Replies to me and mentions;
- joining a space, following a person, saving, copying: no follow.

Suggestions for my work can be on with any other level. Show it as a checkbox under the radios if the radios read as exclusive.

**Who hears an event:**

| Event | Who hears |
| --- | --- |
| A reply | The starter and All replies |
| A reply to a reply | Its parent's author, the starter and All replies |
| A mention | The person mentioned, unless muted |
| A suggestion | The builder of the target piece |
| A suggestion used | Its author, only when they may see where |
| Answered or undone | The people following the post |
| Likes, saves, copies | Nobody |

The same event never reaches anyone twice. Each Activity row says why: "You started this", "You replied".

## Part 4: live replies

New replies don't move the page. When a reply arrives while the post is open, a "New replies" notice appears above the box, and shows them when clicked.

## Checks

- **Unit tests:**
  - the defaults;
  - deduplication;
  - muted hears nothing;
  - Waiting for a first reply excludes Discuss and the starter's own replies;
  - the order is by event time.
- **Playwright:** take the landing page's right column and the control, beside the reference.
