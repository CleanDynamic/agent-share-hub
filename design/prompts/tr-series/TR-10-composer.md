# TR-10: the composer

Branch `tr-10-composer`. Pull request title: **TR-10 Add steps or pieces, Who ran it, live renumbering**.

Pictures `10-composer-added-step.jpg`, `11-composer-moved-piece.jpg`, `12-composer-add.jpg`.

## Part 1: Add, split

The Add menu (`addMenuGroups.ts`, `SandboxView.tsx`) has two groups and one search ("Find a step or piece"):
- Steps: Prompt, Manual step, Code prompt, Check, Approval.
- Inside Step n (the selected step): Text, File, Code, Command, Workflow, Dataset, Repository. Text opens TR-06 Part 5.
Agent, Tool, Team, System prompt, Decision, Result and From Library keep their places per SW-05 and the placement rule; Part 0 lists where each goes and why. `addMenuGroups.test.ts` and the budget test change with it.

## Part 2: Who ran it

Adding a Command asks first: "Claude Code ran it" (goes inside Step n as the next piece) or "I ran it by hand" (a Manual step after Step n). The harness name is the session's. Output and exit code are optional.

Adding a Command by hand asks, after Who ran it: the command; its output (optional, pasted, with "I pasted only part of it"); how it ended (exit code, interrupted, not recorded); how long it took (optional).

## Part 2b: order inside a step

Every piece inside a step has Move up and Move down in its composer menu (not the reader's seven-item menu), and can be dragged within its step. Moving sets `order` for the pieces of that step; an imported order is kept until the builder moves something, and the window then says "Order set by the builder". Moving a piece to another step is Send with Step n (SW-02).

## Part 3: the details column

Selecting a piece inside a step fills the details column the same way as a step: its title, "Command 6.4", Edit, then its sections. After a move it says "was 5.4" until the draft is saved.

## Part 4: live renumbering

Adding, moving or removing a step renumbers every step and piece after it at once, with every link from TR-04 following. The new step shows "Added" until saved.

## Part 5: tests

Add a step before Step 5; every number, input and comment follows. Add a command both ways, with output and exit code. Add Text and tick This is a plan. Move 5.4 above 5.3 and see the order note. Until the registry rows are live, Command is absent from Add.
