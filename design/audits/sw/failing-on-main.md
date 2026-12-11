# Tests still failing on main (SW-11a Part 5)

Nothing here is fixed by SW-11a. Each row was failing on `origin/main` (1125e2f9) in a clean worktree, with the same tests, before or without this branch's changes.

How it was measured: unit tests with `npx vitest run` on the 13 files that fail (three runs on main, plus the whole `npm test` on the branch, which fails the same 19 tests in the same 13 files); end-to-end with Playwright, `desktop` project, `--trace off`, one run of the 69 files that failed on the branch run, 4 workers, on a 4-core machine whose load average was 8 to 10. The sandbox this ran in blocks `*.supabase.co`, `challenges.cloudflare.com`, `www.google.com` (HTTP 403), which many pages ask for on load; most of the end-to-end rows below are that, not a code fault. The cause column is a one-line guess, not a finding.

## Unit tests (`npm test`): 19 tests in 13 files, every one of three runs on main

| File | First line of failure | How often | Cause guess |
|---|---|---|---|
| `src/test/gallery.test.ts` | expected 'id, creator_id, slug, title, outcome,…' to contain 'completeness' (and a second: status 'gallery,published' not 'gallery,posted') | 3 of 3 | The test still names the old column list and status `posted`; the query moved on |
| `src/test/sitemap.test.ts` | expected [ 'https://openbuilds.ai/', …(29) ] to deeply equal [ …(3) ] (and: loadSitemapRows 'in status posted,gallery') | 3 of 3 | The committed sitemap fallback grew; the test names the older, shorter list and status |
| `src/components/compose/CompletenessPanel.test.tsx` | Unable to find an element with the text: output that it worked (and: actual value must be number or bigint, received undefined) | 3 of 3 | The panel's rows were reworded; the tests use the old words |
| `src/components/compose/Inspector.test.tsx` | expected [ { name: 'topic' }, { name: 'tone' } ] to deeply equal [ { name: 'post' }, { name: 'tone' } ] (and: a component is named after decision: [ 'rebuildDecisions.ts' ]) | 3 of 3 | One test uses an old field name; the other flags a file whose name contains `decision` |
| `src/components/compose/RebuildSection.test.tsx` | expected "vi.fn()" to be called 2 times, but got 1 times (and, once in three: no element [data-testid="publish-sheet"]) | 3 of 3 (second test 1 of 3) | The post sheet changed how a rebuild note is written; the second row is timing |
| `src/lib/build/onePrompt.snapshot.test.tsx` | Snapshot `the one-prompt build > draws the List as before 1` mismatched (and the build page's) | 3 of 3 | Snapshot older than the CS look |
| `src/lib/query/readRpcs.test.ts` | the read and write lists of database functions names every function: expected [ …(2) ] to deeply equal [] | 3 of 3 | Two database functions are called in code but missing from the list |
| `src/lib/theme/typeSize.test.ts` | G10: the type prompt's area keeps to the five sizes: expected [ Array(1) ] to deeply equal [] | 3 of 3 | One font size outside the five in that area |
| `src/test/security/ux10Migration.test.ts` | the UX-10 migration comes after UX-09's: expected [ …(18) ] to deeply equal [ …(11) ] (and: feed matches `b.status IN ('posted', 'gallery')`) | 3 of 3 | Later migrations landed between the two the test expects to be adjacent |
| `src/test/security/ux15Export.test.ts` | legal_acceptances is in the generated types: expected null not to be null | 3 of 3 | A table the export names is missing from the generated types file |
| `src/pages/site/build/readerSessions.test.tsx` | a prompt's name on the build page is the tile's number badge: expected undefined to be 'true' | 3 of 3 | CS-02 badge attribute no longer set by the markup |
| `src/pages/site/compose/TileOptions.test.tsx` | Unable to find an accessible element with the role "menuitem" and name "Copy link" | 3 of 3 | Menu opens on a different gesture than the test's mouse press |
| `src/pages/site/compose/wholeTile.test.tsx` | G9: a click still selects, and a hold released in place…: Unable to find an accessible element with the role "menu" | 3 of 3 | Same gesture change as TileOptions |
| `src/lib/errors/report.test.tsx` | (passes alone, 8 of 8) fails in the whole `npm test` run | Flaky: failed in some whole-suite runs, passed in this branch's last one | Timing under load: the suite runs 900 files at once |

## `npm run audit:design`: 7 failed on main, the same 7 on the branch

| Test | First line of failure | How often | Cause guess |
|---|---|---|---|
| `refined/dusk/build-map`, `refined/noon/build-map`, `refined/dusk/composer-map`, `refined/noon/composer-map`, `refined/dusk/composer-card`, `refined/noon/composer-card` | click `getByRole('button', { name: /^Prompt 4, / })` timed out | 6 of 6 | The fixture no longer has a "Prompt 4" tile |
| `refined/noon/prompt-window` | picture differs from the board by 0.28 | 1 of 1 | The board is older than the window |

## `npx playwright test` with no file list

`e2e/tier3/discovery-redirects.spec.ts` has a stray `});` at line 102 (SyntaxError), so Playwright cannot list any test when the whole folder is given. The runs below name every other file.

## End-to-end, `desktop` project: 421 tests failed on main, in 66 of the 69 files rerun there

| File | First line of failure | Failed / run | Cause guess |
|---|---|---|---|
| `e2e/csp/csp.spec.ts` | expect(received).toEqual(expected) // deep equality | 10 of 10 | Violations reported for hosts the sandbox blocks (Supabase, Cloudflare Turnstile) |
| `e2e/loading/fluid.spec.ts` | expect(locator).toHaveCount(expected) failed | 4 of 5 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/phone/phone-fixed-frame-29b.spec.ts` | Error Context: test-results/phone-phone-fixed-frame-29-f3e52-lds-OpenBuilds-and-Activity-desktop/error-context.md | 2 of 4 | A measured value differs from the expected one on a page that had not finished loading its data |
| `e2e/signin/auth-hardening.spec.ts` | expect(locator).toBeVisible() failed | 2 of 4 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/signin/codestyle.spec.ts` | expect(locator).toHaveAttribute(expected) failed | 6 of 6 | A measured value differs from the expected one on a page that had not finished loading its data |
| `e2e/signin/dialog-layout.spec.ts` | expect(received).toBe(expected) // Object.is equality | 9 of 12 | A measured value differs from the expected one on a page that had not finished loading its data |
| `e2e/signin/dialog-motion.spec.ts` | expect(received).toBe(expected) // Object.is equality | 3 of 3 | A measured value differs from the expected one on a page that had not finished loading its data |
| `e2e/signin/dialog-open.spec.ts` | TimeoutError: locator.click: Timeout 15000ms exceeded. | 7 of 18 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/signin/dialog-views.spec.ts` | page.evaluate: TypeError: Cannot read properties of null (reading 'getBoundingClientRect') | 4 of 4 | A measured value differs from the expected one on a page that had not finished loading its data |
| `e2e/signin/halftone.spec.ts` | expect(locator).toHaveCount(expected) failed | 4 of 4 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier1/activity-site-frame.spec.ts` | expect(locator).toHaveCount(expected) failed | 3 of 3 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier1/auth-entry.spec.ts` | TimeoutError: locator.waitFor: Timeout 15000ms exceeded. | 17 of 17 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier1/between-boards.spec.ts` | expect(locator).toBeVisible() failed | 2 of 14 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier1/build-site-frame.spec.ts` | expect(locator).toBeVisible() failed | 19 of 33 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier1/build-skeleton.spec.ts` | expect(received).toBeLessThan(expected) | 1 of 2 | A measured value differs from the expected one on a page that had not finished loading its data |
| `e2e/tier1/build-thread.spec.ts` | expect(locator).toHaveAttribute(expected) failed | 1 of 2 | A measured value differs from the expected one on a page that had not finished loading its data |
| `e2e/tier1/builds-filters.spec.ts` | expect(received).toEqual(expected) // deep equality | 2 of 16 | A measured value differs from the expected one on a page that had not finished loading its data |
| `e2e/tier1/home-site-frame.spec.ts` | expect(locator).toBeVisible() failed | 4 of 15 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier1/post-thread.spec.ts` | TimeoutError: locator.click: Timeout 15000ms exceeded. | 2 of 2 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier1/profile-site-frame.spec.ts` | expect(locator).toBeVisible() failed | 11 of 12 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier1/prompt-attachments.spec.ts` | TimeoutError: locator.getAttribute: Timeout 15000ms exceeded. | 1 of 1 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier1/rebuild-site-frame.spec.ts` | expect(locator).toBeVisible() failed | 13 of 17 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier1/signin-fallback.spec.ts` | expect(locator).toBeVisible() failed | 1 of 2 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier1/signin-site-frame.spec.ts` | expect(locator).toHaveAttribute(expected) failed | 14 of 20 | A measured value differs from the expected one on a page that had not finished loading its data |
| `e2e/tier1/site-frame.spec.ts` | expect(locator).toBeFocused() failed | 1 of 12 | A measured value differs from the expected one on a page that had not finished loading its data |
| `e2e/tier1/unsent-prompt.spec.ts` | TimeoutError: locator.click: Timeout 15000ms exceeded. | 2 of 3 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier1/ux03-build.spec.ts` | expect(received).toBeLessThanOrEqual(expected) | 1 of 2 | A measured value differs from the expected one on a page that had not finished loading its data |
| `e2e/tier1/ux03-feed.spec.ts` | expect(locator).toHaveText(expected) failed | 1 of 7 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier1/wide-layout.spec.ts` | TimeoutError: locator.waitFor: Timeout 15000ms exceeded. | 29 of 29 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier2/connected.spec.ts` | expect(locator).toContainText(expected) failed | 3 of 6 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier2/messaging.spec.ts` | expect(locator).toBeVisible() failed | 1 of 19 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier2/notifications.spec.ts` | expect(locator).toBeVisible() failed | 9 of 18 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier2/pieces-in-full.spec.ts` | expect(locator).toContainText(expected) failed | 1 of 2 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier2/rebuilds.spec.ts` | TimeoutError: locator.click: Timeout 15000ms exceeded. | 1 of 8 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/analytics-builds.spec.ts` | expect(locator).toHaveText(expected) failed | 3 of 5 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/build-comments.spec.ts` | expect(locator).toContainText(expected) failed | 3 of 7 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/build-notifications.spec.ts` | expect(locator).toHaveCount(expected) failed | 4 of 4 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/build-page-repaint.spec.ts` | expect(locator).toBeVisible() failed | 17 of 17 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/builds-feed.spec.ts` | expect(locator).toBeVisible() failed | 4 of 4 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/compose-v2.spec.ts` | TimeoutError: locator.click: Timeout 15000ms exceeded. | 13 of 13 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/connect-page.spec.ts` | TimeoutError: locator.click: Timeout 15000ms exceeded. | 7 of 11 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/drafts-sessions.spec.ts` | TimeoutError: locator.click: Timeout 15000ms exceeded. | 2 of 3 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/engagement.spec.ts` | expect(locator).toBeVisible() failed | 6 of 6 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/feed-repaint.spec.ts` | expect(locator).toBeVisible() failed | 20 of 24 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/footer-pages.spec.ts` | page.goto: net::ERR_FAILED at http://127.0.0.1:8081/rules | 18 of 18 | Route did not load (net::ERR_FAILED) while the dev server was busy |
| `e2e/tier3/frame-no-rail.spec.ts` | TimeoutError: locator.waitFor: Timeout 45000ms exceeded. | 4 of 4 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/home-ground.spec.ts` | TimeoutError: locator.waitFor: Timeout 15000ms exceeded. | 19 of 19 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/home-two-tabs.spec.ts` | expect(locator).toBeVisible() failed | 8 of 8 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/hostile-content.spec.ts` | expect(locator).toHaveText(expected) failed | 1 of 2 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/import-destination.spec.ts` | expect(locator).toHaveText(expected) failed | 3 of 12 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/import-repaint.spec.ts` | expect(locator).toHaveCount(expected) failed | 4 of 25 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/library-builds.spec.ts` | expect(locator).toBeVisible() failed | 4 of 7 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/lineage-readable.spec.ts` | expect(locator).toBeVisible() failed | 2 of 2 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/lineage-rebuilds.spec.ts` | expect(locator).toBeVisible() failed | 5 of 5 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/messages-build.spec.ts` | TimeoutError: locator.pressSequentially: Timeout 15000ms exceeded. | 3 of 4 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/moved-routes-frame.spec.ts` | expect(locator).toBeVisible() failed | 14 of 19 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/oauth-consent.spec.ts` | expect(locator).toBeVisible() failed | 3 of 4 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/openbuilds-post.spec.ts` | expect(locator).toHaveText(expected) failed | 3 of 7 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/openbuilds-spaces.spec.ts` | expect(locator).toBeVisible() failed | 1 of 2 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/paste-transcript.spec.ts` | locator.click: Error: strict mode violation: getByRole('button', { name: 'Read it' }) resolved to 2 elements: | 3 of 4 | Two buttons share a name: the test assumes one |
| `e2e/tier3/personal-redirects.spec.ts` | expect(locator).toContainText(expected) failed | 3 of 4 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/post-links.spec.ts` | TimeoutError: locator.click: Timeout 15000ms exceeded. | 16 of 22 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/profile-builds.spec.ts` | expect(locator).toBeVisible() failed | 9 of 9 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/progress-page.spec.ts` | expect(locator).toHaveCount(expected) failed | 10 of 10 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/provenance-line.spec.ts` | expect(locator).toHaveText(expected) failed | 10 of 11 | Waits for content that needs a host the sandbox blocks (Supabase 403, Turnstile), or the machine was slow |
| `e2e/tier3/publish-repaint.spec.ts` | expect(locator).toHaveCSS(expected) failed | 8 of 22 | A measured value differs from the expected one on a page that had not finished loading its data |

Not measured: the `mobile` project (the whole-suite run on the branch stopped at the 3000 second limit after the `desktop` project), so nothing is claimed about it here. `e2e/sw/*` ran at both widths inside the specs themselves.
