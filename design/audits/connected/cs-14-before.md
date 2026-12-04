# CS-14 plan

## Assumptions (checked on disk before any code)

- Main is at `cf469a8` (CS-13 and CS-13b merged). Work is on `claude/adoring-franklin-ahwogb`, the branch this session may push to, not `cs-14-remove`. Dependencies were not installed; `npm ci` was run first.
- Inventory table 6: every `src/` file it names exists on this main. Nothing is missing.
- New since the inventory (found by searching for streak, badge, xp, reproduc, bounty, reward, donat, checkout, subscription outside the table): `src/lib/progress/goals.ts` and `src/components/progress/SectionRefusal.tsx` (the progress page's goals and refusal card), `src/pages/dev/catalogue/ProofSection.tsx`, `ChartsSection.tsx`, `PanelsSection.tsx`, `CompositionsSection.tsx` (dev catalogue pages that draw the removed parts), `src/lib/profile/profileSide.ts`, `src/lib/analytics/buildStats.ts`, `src/lib/build/runsPerWeek.ts`. Most other hits for "badge" and "subscription" are the generic UI badge and realtime subscriptions, and stay.
- Stripe edge functions exist as listed: `create-checkout-session`, `create-donation-session`, `create-subscription-session`, `create-pwyw-checkout-session`, `create-split-checkout-session`, `create-project-package-session`, `verify-project-package`. Left in place.
- Newest migration is `20261206120000_cs11_notifications.sql`; the two new files are stamped after it.

## Plan

- Part 0: this file.
- Part 1: games -> verified by: `tsc`, tests of the files left, no import of a removed file.
- Part 2: money -> verified by: tsc, tests, a search for the client calling the Stripe functions.
- Part 3: proof, `index.html` and `SeoHead` -> verified by: tests, a search of `index.html`.
- Part 4: two migrations, written, not applied -> verified by: reading them against the migrations that made the objects.
- Part 5: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, `npm run build`, search of the bundle for the removed words.
