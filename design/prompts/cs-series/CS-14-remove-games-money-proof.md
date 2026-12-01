# CS-14 · Remove games, money and proof

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After CS-13 has merged. Read the README (Decision 8) and `CONNECTIVITY.md` section 2. Use inventory table 6. Pull main. Branch `cs-14-remove`. Open one pull request titled `CS-14 remove games money proof`. **This prompt writes migrations and does not apply them.**

## Part 0: plan

The README's audit file and plan. Re-check inventory table 6 on current main; list anything new.

## Part 1: games

Remove from the UI and stop writing: streaks (`src/components/streaks/`, `StreakDay.tsx`, `ActivityGrid.tsx`), `GamificationToasts` (and its mount in `Layout.tsx`), trophies, the skill tree, XP and levels (`src/lib/progress/weekly.ts` and its callers), badges and challenges. Routes that only served them redirect to `/`. Delete the components and their tests when nothing else imports them.

## Part 2: money

Remove bounty, reward, price, tip, donation and subscription UI and routes (bounty routes already redirect to `/openbuilds`; keep the redirects). The Stripe edge functions (`create-checkout-session`, `create-donation-session`, `create-subscription-session` and the rest) are left in place and listed in the report for Miles to switch off in Supabase; the client stops calling them.

## Part 3: proof

Remove reproductions, "still works", re-confirming and the Completeness score from every page; stop writing `build_reproductions` and `builds.reproduction_count`; remove the `run_reported` and `build_reconfirmed` XP reasons from the client. Change `index.html`'s title and description to describe sharing and rebuilding builds, with no proof words, and update the matching `SeoHead` defaults.

## Part 4: migrations (written, not applied)

Two files:

1. `<timestamp>_cs14_stop_writing.sql`: drops the triggers and functions that award XP or badges and count reproductions, so nothing writes them.
2. `<timestamp>_cs14_drop_data.sql`, commented at the top "Optional. Drops data. Apply only after exporting it if wanted.": drops the XP, badge, trophy, streak, bounty and reproduction tables and columns found in table 6, and `openbuild_posts.reward_gbp` and `closes_at`.

The pull request lists both, says the code works with either, both or neither applied, and asks Miles which to apply.

## Part 5: check

`npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`. Search the built bundle for the removed words and list any left.
