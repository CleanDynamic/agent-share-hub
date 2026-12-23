/* AG-05: each harness's own approval modes, by its own names. PURE data.

   Every mode is read from the harness's own documentation, with the page and the month. The line says only what that page says, never
   whether it is wise, and never that two harnesses' modes are the same. A harness whose page lists none has none here, and the
   question falls back to `APPROVAL_MODES`.

   `reads` is for the readers that only know the four `APPROVAL_MODES` (classification, the trust boundary, the setup prompt). It is set
   only where the page plainly says one of them, and is never shown. */

import type { ApprovalMode } from "@/lib/build/agentFields";

export interface ToolMode {
  /** The harness's own name for it. */
  name: string;
  /** What its page says it does, in one line. */
  line: string;
  source: string;
  /** The month it was read. */
  checked: string;
  reads?: ApprovalMode;
}

type Said = readonly [name: string, line: string, reads?: ApprovalMode];
const from = (source: string, modes: readonly Said[]): readonly ToolMode[] => modes.map(([name, line, reads]) => ({ name, line, source, checked: "2026-12", ...(reads ? { reads } : null) }));

/** Desktop's five; Devin Local is the same agent in the same app. */
const DEVIN_LOCAL = from("https://docs.devin.ai/desktop/devin-local/modes", [
  ["Code", "Edits files in the workspace without asking. Commands, web fetches and MCP tools ask unless a rule allows them.", "risky"],
  ["Smart", "Edits files in the workspace without asking. A fast model lets other actions through when it judges them safe. The rest ask.", "reviewer"],
  ["Ask", "Reads and answers. Changes nothing."],
  ["Plan", "Reads and writes a plan for you to approve."],
  ["Bypass Permissions", "Never asks, unless the organisation's policy requires approval.", "full"],
]);

/** By registry id. */
export const HARNESS_MODES: Readonly<Record<string, readonly ToolMode[]>> = {
  "claude-code": from("https://code.claude.com/docs/en/permission-modes", [
    ["default", "Reads without asking. Asks before edits and commands.", "every"],
    ["acceptEdits", "Edits files without asking. Other actions follow your rules.", "risky"],
    ["plan", "Reads and plans. Changes nothing until you approve the plan."],
    ["auto", "Doesn't ask. A separate model checks actions before they run.", "reviewer"],
    ["dontAsk", "Refuses anything not already allowed."],
    ["bypassPermissions", "Doesn't ask, with a few exceptions.", "full"],
  ]),
  codex: from("https://developers.openai.com/codex/config-reference", [
    ["on-request", "Works inside its sandbox without asking. Asks before going outside it.", "risky"],
    ["never", "Never asks. Its sandbox still limits what it can do."],
    ["granular", "Asks for some kinds of action, and refuses the others."],
  ]),
  cursor: from("https://cursor.com/docs/agent/security/run-modes", [
    ["Auto-review", "Runs what the allowlist or the sandbox covers. A model reviews the other calls.", "reviewer"],
    ["Allowlist", "Runs what is on the allowlist without asking.", "risky"],
    ["Run Everything", "Every tool call runs without asking.", "full"],
  ]),
  "copilot-cli": from("https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference", [
    ["default", "Asks about anything not already allowed.", "every"],
    ["assisted", "A model approves the requests it judges safe. The rest ask.", "reviewer"],
    ["allow-all", "Never asks. Deny rules still apply.", "full"],
  ]),
  "devin-desktop": DEVIN_LOCAL,
  "devin-local": DEVIN_LOCAL,
  "devin-cli": from("https://docs.devin.ai/cli/reference/permissions", [
    ["Normal", "Reads without asking. Asks before edits and commands.", "every"],
    ["Accept Edits", "Edits files in the workspace without asking. Commands and edits elsewhere ask.", "risky"],
    ["Smart", "Edits files in the workspace without asking. A fast model lets other actions through when it judges them safe. The rest ask.", "reviewer"],
    ["Bypass", "Never asks.", "full"],
    ["Autonomous", "Runs commands in a sandbox without asking. Edits made outside the sandbox still ask."],
  ]),
  antigravity: from("https://antigravity.google/docs/agent-settings", [
    ["Request Review", "Runs commands in the sandbox without asking. Asks before running one outside it.", "risky"],
    ["Auto", "Works in the sandbox and the workspace without asking. Outside the sandbox, it runs what it judges safe and asks about the rest.", "reviewer"],
    ["Turbo", "Every command runs without asking, with no sandbox.", "full"],
  ]),
  "antigravity-cli": from("https://antigravity.google/docs/agent-settings", [
    ["default", "Asks before changing files. Commands follow its tool permission setting.", "every"],
    ["auto", "Edits files in the workspace without asking, and runs commands it judges safe. Asks about the rest.", "reviewer"],
    ["accept-edits", "Edits files in the workspace without asking. Commands follow its tool permission setting.", "risky"],
    ["plan", "Reads and outlines a plan before making edits."],
    ["strict", "Asks before every tool call that isn't a read.", "every"],
    ["always-proceed", "Runs every tool without asking.", "full"],
  ]),
  "gemini-cli": from("https://github.com/google-gemini/gemini-cli/blob/main/docs/reference/configuration.md", [
    ["default", "Asks before each tool call.", "every"],
    ["auto_edit", "Edits files without asking. Asks before other tools.", "risky"],
    ["plan", "Reads only."],
    ["yolo", "Every tool call runs without asking.", "full"],
  ]),
};
