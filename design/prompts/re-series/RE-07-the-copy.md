# RE-07: the read-through and the copy

Branch `re-07-the-copy`. Pull request title: **RE-07 a fresh agent makes it from the build alone, and what differs goes back in**.

The AI that wrote the build knows the project, so it can't see what it left out. An agent that has never seen it can.

Instructions and passes only: no new tool.

## Part 0: plan

From each harness's documentation, with the date read: how an agent with a clean context is started, what it can see, how its folder and permissions are held. Where there is none, a new session the builder opens does the same job.

## Part 1: the read-through

Pass 8, done by default where a fresh agent can be started. It gets the build and nothing else: not the project, the breakdown or the conversation. Part by part it answers:

- What would I have at the end of this step, exactly?
- Where would I have to guess, or choose?
- What does it use that no earlier step made and I wasn't given?
- What would two people doing this make differently?

Each answer is matched to a detail, or becomes a new one. The prompts change; the answers aren't argued with. Repeat for any part that changed, until a part comes back with nothing to guess, at most three times. What is left is open.

## Part 2: the copy

Pass 9, offered: "I can have a fresh agent make this from the build alone, then compare the two. It uses your own allowance and may take a while. All of it, or one part?" Only on a yes, for this build.

- A new, empty folder. The agent is told not to look elsewhere. That is an instruction and not a sandbox: tell the builder when their harness can't enforce it.
- The harness's permission prompts stay on. Never a flag that skips them.
- No live accounts or real keys. A step that needs one uses a stand-in, and says so.
- It sends the prompts as written, in order, doing the manual steps as written. No help, no extra instructions. If it has to be helped, that is a finding.

## Part 3: comparing

The writing AI goes through the breakdown detail by detail, with both in front of it, by running them on the same inputs, putting the same screens side by side, and reading the two documents or workflows together. Each is **the same**, **different** or **couldn't tell**.

Different code that does the same is the same. Never compare files.

For each difference, find which it is: the prompt didn't say it, said it unclearly, or said it and the model didn't do it. The first two change the prompt. The third moves the detail to a tile, or adds a Check. Then make again from the first changed step, at most twice more, asking each time.

Anything found that no detail covered is the most useful result there is: record it, and go back over that subject for the area it came from.

## Part 4: what is kept

The details, their homes and what is open. Not that a copy was made, how many times, or how close it came. The document has no field for it, and the method says never to write it in a title, description or note. The builder is told what changed because of it, in two or three lines.

## Part 5: tests

With ten planted details taken out of the `invoice-tool` build on purpose, the report says how many the read-through found, how many the copy found, and what each missed. The skill names only commands recorded in Part 0.
