// The connector's address, its one terminal command and each tool's own guide.
//
// UI-P45. These are the strings a creator carries into somebody else's product,
// so they are written once here and the guide, the page and the tests all read
// them. `src/pages/Connect.tsx` imports it (SV-01: it used to keep its own
// copy); `public/ai.txt` carries the address too.

/**
 * The connector's address: this project's `mcp` edge function, built from the
 * project address in `VITE_SUPABASE_URL`, in this one place.
 *
 * It was written out in full, so that a local build pointed at another project
 * still showed the live address. A second copy of the address is what SV-01
 * removed; a build made for the live project (every deploy) has the live one.
 */
export const CONNECTOR_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/mcp`;

/** The one line Claude Code needs. Built from the address, never retyped. */
export const CLAUDE_CODE_COMMAND = "claude mcp add --transport http openbuilds " + CONNECTOR_URL;

export const CONNECTOR_TOOLS = ["Claude", "Claude Code", "ChatGPT", "Cursor"] as const;

export type ConnectorTool = (typeof CONNECTOR_TOOLS)[number];

export interface GuideLink {
  label: string;
  href: string;
}

/** Each tool's own help, linked rather than restated. Claude Code has none. */
export const GUIDE_LINKS: Partial<Record<ConnectorTool, GuideLink>> = {
  Claude: {
    label: "Anthropic's guide to custom connectors",
    href: "https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp",
  },
  ChatGPT: {
    label: "OpenAI's guide to Developer Mode and MCP apps",
    href: "https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt",
  },
  Cursor: {
    label: "Cursor's MCP documentation",
    href: "https://cursor.com/docs/mcp",
  },
};

/**
 * MC-09: the OpenBuilds plugin for coding tools, as `/connect` step 3 shows it. The plugin is MC-10's; this is the
 * command the reference picture (design/reference/connector/pictures/04-proposed-connect.jpg) draws, for MC-10 to
 * confirm against each harness's own install route.
 */
export const PLUGIN_INSTALL_COMMAND = "claude plugin install openbuilds";
