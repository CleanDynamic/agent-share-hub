# CM-06: the reply box

Branch `cm-06-reply-box`. Pull request title: **CM-06 one reply box: Attach work, Add a step, Build a reply**.

Decision 6. Match `05-proposed-reply.jpg` and the suggested edit in `03-proposed-post.jpg`.

## Part 0

Plan file. Record:
- `ReplyBox.tsx`, `StepTileEditor.tsx` ("Saved to Drafts") and `PhoneReplyBar.tsx`;
- `makeReplyDraft` and `replyTileInput`;
- `AttachPicker.tsx` and `attach.ts`;
- "Reply with a build" and how it makes a build and a reply;
- how a suggestion is stored (CS-07) and shown in a reply.

## Part 1: one box

- **The box's placeholder:** "Explain your idea, ask a question or share work that may help."
- **Under it:**
  - Attach work, Add a file and Add a step as buttons;
  - "Build a reply" as a text action;
  - Reply as the primary button.
- **The CM-02 reminder** sits under the box.

## Part 2: Attach work

Attach work opens a menu in the recipe's control fill:
- **Your published work:** builds, sessions and steps you've posted;
- **Your drafts:** each draft, opening into its sessions and steps as checkbox rows, with "choose what to share";
- **Saved work:** from your Library;
- **Paste a work link:** a build, session or step address.

Each chosen piece shows in the box as a well:
- its tag;
- its source ("From your draft Booking widget · Snapshot of 16 Dec");
- for a draft piece, "You are sharing this step only. The rest of your draft stays private.";
- Remove.

The menu is the same on a phone, as a sheet.

## Part 3: Add a step, owned by the reply

- "Add a step" writes a step into the box: Prompt or Code, harness and model, as `StepTileEditor` does.
- On posting, the step is stored as a snapshot attachment of the reply (`post_attachments.snapshot`). `makeReplyDraft` is no longer called.
- "Save to a draft" under the step is optional. It copies the step into a draft with `source_ref` back to the reply.
- Existing replies whose step lives in a draft read as today.

## Part 4: Build a reply

"Build a reply" opens the composer with a bar: "Replying to '<post title>'". Posting the build posts the reply with the build attached, once. The build's page shows "Shared in reply to '<post title>'". Remove "Reply with a build".

## Part 5: suggested edits in replies

A reply carrying a suggestion (CS-07) shows:
- "Suggested edit" at 13/500 `--text2` above the piece, then "to Step 2 of <build>";
- under the piece:
  - "Compare with the original" (CM-08);
  - "Open the original step";
  - once used, "Used in <build>" (only when the viewer may see that build).

## Checks

- **Unit tests:**
  - Add a step makes no draft;
  - a draft piece is shared as a dated snapshot;
  - Build a reply posts one reply;
  - "Used in" is hidden when the destination is private.
- **Playwright:** the box with the menu open, beside `05-proposed-reply.jpg`. Then at 390.
