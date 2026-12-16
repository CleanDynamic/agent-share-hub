# RT-07: the model picker follows the route

Branch `rt-07-model-picker`. Pull request title: **RT-07 model picker grouped by route**.

Match `07-proposed-model-picker.jpg`.

## Part 0

Plan file. Record:
- how `ModelPicker` builds its list from `tool` today (`fixed`, `any`, `tiers`, `hidden`, `none`);
- how `anyWithoutTool` works;
- every call site.

## Part 1: groups

- `ModelPicker` takes the step's route instead of one tool, keeping `tool` working for callers that pass it.
- It lists one group per link that offers models:
  - "<harness> runs" for the harness;
  - "Through <tool>" for each tool that does job 2 or job 6.
- Within a group:
  - current models first, in the registry's order;
  - then retired ones, muted, with "Retired <date>".
- A link that offers no models shows no group.

## Part 2: roles in the list

When the step has models with roles (RT-06), each chosen model shows its role on the right, in 13 muted text: "main", "subagents".

## Part 3: fixed lists that take other models

- `fixed` with `other: true` already allows a typed model. Keep it.
- Where the research shows a tool takes your own key or other providers (Codex local clients, GitHub Copilot, Antigravity for Gemini keys), RT-09 sets `other: true`. This prompt makes sure "Another model" always shows, whatever `other` is, because builds record what happened, not what a tool officially allows. Record this choice in the report as a question for Miles.

## Part 4: requested and ran as

- In the edit window, beside a model, "Ran as" and "Served by" (RT-05's `ran_as` and `served_by`) can be set from the same picker.
- A model the registry marks as redirected (from RT-09: Gemini 4 Argon to Gemini 4 Carbon) fills "Ran as" with the redirect, labelled as worked out from the registry. The maker can clear it.

## Checks

- **Unit tests:**
  - groups follow the route;
  - retired models are listed, muted and dated, and never suggested first;
  - "Another model" always shows;
  - the role labels.
- **Playwright:** `e2e/routes/model-picker.spec.ts` takes `07` beside the reference picture.
