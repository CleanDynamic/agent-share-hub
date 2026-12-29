/* MC-09: the words of /connect and of the consent screen's switches.

   Sentence case, British English, no em dashes. "Sources" is the hub's word for anything sent in, "compose" is what an
   AI does to write a draft, and a harness is never an "app" (design/prompts/mc-series/README.md, House rules). The
   switches' names and defaults are `SWITCHES` in src/lib/build/hub.ts, the one list Manage reads too; this file holds
   what each one means and the line that says what none of them can do. */

import { SITE_NAME } from "@/lib/site";

import type { Scope } from "@/lib/build/hub";

export const CONNECT_COPY = {
  /** The page's three steps. */
  steps: ["Add the connector", "Ask your AI", "Coding tools: add the plugin"] as const,
  /** Joined to the last line before the address: where the builder chooses. */
  choose: "Then choose what it may do.",
  /** What each switch means, under its name on Connect and on the consent screen. */
  switchLines: {
    sources_write: "Raw sessions and files you choose",
    drafts_write: "Builds your AI writes, waiting for you to post, and where you are in a build you're making",
    sources_read: "Lets it read what other tools sent, your collections, and what's new from people you follow. Every read is logged",
    proposals_write: "With suggested edits. Saved privately until you send them",
  } satisfies Record<Scope, string>,
  never: "It can never post, publish or read anyone else's drafts.",
  /** Signed out, under the switches: they are information until there is an account to set them on. */
  signedOut: "Sign in to choose these for each tool you connect. You can change them later on Drafts, under Manage.",
  switchesLabel: "What it may do",
  askLead: "Say one of these in any connected tool.",
  /** The site's name whole, as UX-14 has every shown use read it ("OpenBuilds" in the picture). */
  phrases: [`Put this on ${SITE_NAME} so someone else can make it`, `Send this session to ${SITE_NAME} raw`, "Find builds in my work"] as const,
  lands: "Raw goes to Sources. Composed goes to Drafts, linked to its sources. Keys and passwords are removed before anything is kept.",
  pluginLead: "It takes a finished project apart with you, or finds your past sessions on this computer and sends only the ones you pick.",
  pluginLabel: (tool: string) => `The plugin's install commands for ${tool}`,
  pluginCopy: (tool: string) => `Copy both lines for ${tool}`,
  /** RE-10: what to type once it is installed. */
  pluginStart: "Then say",
  pluginMake: "/openbuilds make",
  pluginStartAfter: "in the project's folder. In Codex, ask for it in words.",
  noConnector: "No connector? Use the Extractor on the",
  importPage: "Import page",
  /** The consent screen. */
  consentBody: (application: string) => `This will let ${application} work with your ${SITE_NAME} account, as you choose below.`,
  consentSaveFailed: "Your choices could not be saved, so nothing was allowed. Try again.",
  consentLater: "You can change these later on Drafts, under Manage.",
} as const;
