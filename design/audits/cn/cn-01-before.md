# CN-01 plan

- **L1.** `CompletenessPanel` is reached: `Compose.tsx` → `ComposeFrame` → `RightPanelContent`. It is kept. The publish sheet's "fix this" rows (`onFocusRequirement` → `focusRequirement` in `ComposeFrame.tsx`) press the panel's rows by `data-requirement`; without the panel they press nothing. Removing it needs those rows moved first. Question for Miles.
- **L2.** Nothing in `ActivityView.tsx`, `activityModel.ts` or the data read writes "completeness 86 · 41 reproduced": a row's line is the stored message, and a `published` one stores "posted a new build", which draws nothing. The line is the `published` row of `design/fixtures/sample-data.json`, which the dev fixtures feed to the page. Emptied there.
- **L3.** `/upload`, `/upload/blueprint`, `/upload/blog` → `/compose/new`. `/content/:id` and `/b/:id` (not `reblog-`) → `/b2/<slug>` through `ContentRedirect`, which finds the build by slug, id or `source_content_item_id`; a post with no build says so. Pages deleted: `Upload`, `UploadTypeSelector`, `BlogUpload`, `ContentDetail` (+ its test), `LegacyUploadNotice`.
- **L4.** No answer from Miles: today's words stay (Rebuild, Use this).
