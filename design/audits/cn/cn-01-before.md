# CN-01 plan

- **L1.** `CompletenessPanel` was reached (`Compose.tsx` → `ComposeFrame`). The publish sheet's only use of it was its row for a missing first step (`instruction_or_artefact`), which clicked the panel's row. That is now `requirementTarget.ts` (select the step, or add one), called directly. The panel and its test are deleted.
- **L2.** Nothing in `ActivityView.tsx`, `activityModel.ts` or the data read writes "completeness 86 · 41 reproduced": a row's line is the stored message, and a `published` one stores "posted a new build", which draws nothing. The line is the `published` row of `design/fixtures/sample-data.json`, which the dev fixtures feed to the page. Emptied there.
- **L3.** `/upload`, `/upload/blueprint`, `/upload/blog` → `/compose/new`. `/content/:id` and `/b/:id` (not `reblog-`) → `/b2/<slug>` through `ContentRedirect`, which finds the build by slug, id or `source_content_item_id`; a post with no build (an old blog post) keeps `ContentDetail`, which draws it. Pages deleted: `Upload`, `UploadTypeSelector`, `BlogUpload`, `LegacyUploadNotice`.
- **L4.** No answer from Miles: today's words stay (Rebuild, Use this).
