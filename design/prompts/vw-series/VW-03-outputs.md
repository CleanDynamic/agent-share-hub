# VW-03: the output viewer

Branch `vw-03-outputs`. Pull request title: **VW-03 output viewer**.

Match the first section of `openbuilds-five-viewers.mp4`, and `pictures/panel-*-3-output.jpg`.

## Part 0

Plan file. Record every output kind ST-00's and VW-00's audits found, and for each:
- how it is stored;
- how its source is signed;
- what draws it today.

Record Decision 5's state: whether `VITE_ARTIFACT_FRAME_URL` is set and the second Netlify site answers.

## Part 1: items

`outputItemsOf(build)` lists every output of the build in step order. The viewer opens on the one pressed.

It includes:
- files;
- code (handed to VW-05's viewer when that has merged);
- pictures;
- documents;
- audio;
- video;
- a comment's output when opened from that comment.

Each item knows its step, the step that made it, its kind, its size and its signed source.

## Part 2: one stage per kind

As the reference README's table says:
- **Text:** reads full width.
- **HTML artifact:** runs live from the page in `artifact-frame/`, at `VITE_ARTIFACT_FRAME_URL`, fenced as Decision 5 says. This part builds that page, its policy and the message that carries the HTML to it. With the setting absent it falls back to its picture, or the file's card, with Download and no "Open in a new tab".
- **Picture:** as the picture viewer.
- **PDF and documents:** page down with "Page n of m".
- **Audio:** shows its waveform, worked out from the file in the browser.
- **Video:** plays with its controls.

Draw each with what the repo has. List any kind that needs more.

## Part 3: the panel

- Context: "Step n · made by Step m".
- Title: the file name.
- Meta: "kind · size".
- Actions: Download, Save, Share, Copy link.
- Conversation: the step's comments, with "Comment on Step n".

## Checks

- **Unit tests:**
  - the items and their order;
  - each kind picks its stage;
  - the HTML frame has `sandbox="allow-scripts"` and never `allow-same-origin`;
  - the fallback shows when `VITE_ARTIFACT_FRAME_URL` is not set, with Download and nothing that opens the artifact;
  - the page's policy allows inline scripts and no network, forms or top navigation, and names only OpenBuilds as its framer;
  - nothing makes a `blob:` or same-address page out of an artifact.
- **Playwright:** the outputs section of the five-viewers walk at both sizes.
