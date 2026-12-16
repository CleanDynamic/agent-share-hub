# VW-04: the live result

Branch `vw-04-live-result`. Pull request title: **VW-04 live result viewer**.

Match the second section of `openbuilds-five-viewers.mp4`, and `pictures/panel-*-4-result.jpg`.

## Part 0

Plan file. Record:
- result nodes on main: `payload.url`, `kind`, `uses`, `summary`;
- `ResultFrame`;
- where the build page draws the Result.

## Part 1: the stage

Pressing the build's Result, or its link, opens the app at `payload.url`, live, in the Decision 5 sandbox.
- **The toggle:** a Desktop and Phone toggle above it. Desktop is 1280 wide scaled to the stage; Phone is 390 wide in a rounded frame. The change eases.
- **Sites that refuse framing:** they show the result's picture, if it has one, and Open in a new tab.
- **Loading:** while the app loads, the stage shows the card surface, not a spinner.

## Part 2: the panel

- Context: "Deployed by Step n" (Decision 6).
- Title: the build's title.
- Meta: "Live · host".
- Text: the summary.
- Actions: Open, Copy link, Rebuild, Save.
- Conversation: the build's comments.

## Checks

- **Unit tests:**
  - the step that deployed it;
  - the toggle's sizes;
  - the fallback for a refused frame.
- **Playwright:** the live result section at both sizes, served by a local page in the walk.
