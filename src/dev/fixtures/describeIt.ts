// SW-09: the fake `describe-step` the dev page's Session progression calls. Nothing leaves the page.
//
// `found` answers as the function would for "Claude Code in a git worktree on my machine, asked before risky edits, Sonnet on
// high", after a short wait so the busy button can be seen; `fail` answers as a deployment with no key does.

import { DESCRIBE_IT_COPY, checkFound, type DescribeCall } from "@/lib/build/describeIt";
import { MODEL_VERSIONS } from "@/lib/models/registry";

const WAIT_MS = 600;
const wait = () => new Promise((done) => window.setTimeout(done, WAIT_MS));

/** A current Claude model, by name, so the answer reads as one the harness offers. */
const claude = MODEL_VERSIONS.find((version) => version.lab === "Anthropic" && version.status === "current")?.name ?? "Claude";

/** What the dev page types into the box when it opens on Describe it with `&text=1`. */
export const DESCRIBE_SAMPLE = `Claude Code in a git worktree on my machine, asked before risky edits, ${claude} on high, to move the checkout to Stripe.`;

export const fakeDescribe = (how: "found" | "fail"): DescribeCall =>
  async (kind) => {
    await wait();
    if (how === "fail") return { ok: false, line: DESCRIBE_IT_COPY.notSetUp };
    // Checked as the real call checks it: an option not on its list (approval_mode "yolo") never reaches the window.
    return { ok: true, found: checkFound(kind, { harness: "Claude Code", model: claude, effort: "high", environment: "local", isolation: "worktree", approval_mode: "risky", goal: "Move the checkout to Stripe", invented: "dropped" }) };
  };
