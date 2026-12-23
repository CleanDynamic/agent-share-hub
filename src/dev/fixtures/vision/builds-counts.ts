/** CL-08: the builds with each value, as `02-proposed-filters.jpg` counts them, and what is on. Imports nothing, so a browser spec can read it. */
export const visionBuildsCounts: Record<string, number> = {
  "built:web-app": 11, "built:automation-workflow": 9, "built:configured-assistant": 6, "built:document-or-report": 5, "built:script-or-tool": 3,
  "field:software": 31, "field:marketing-and-sales": 22, "field:finance": 18, "field:data": 11, "field:education": 9,
  "stack:ai-applications.claude-code": 34, "stack:ai-applications.cursor": 21, "stack:data-storage.supabase": 12, "stack:applications.n8n": 9,
  "code-changes:no-code-changes-needed": 41, "payment:no-paid-service-required": 38, "setup:no-setup-beyond-an-account": 27,
  "action:sends-nothing": 52, "action:sends-messages": 6, "action:changes-files-or-records": 14, "action:spends-money": 1,
  "ai-when-used:ai-needed-when-used": 61, "ai-when-used:ai-optional-when-used": 12, "ai-when-used:no-ai-needed-when-used": 47,
  "input:text": 44, "input:document": 17, "output:text": 39, "technique:mcp": 21, "technique:agent-loop": 14, "where-it-ran:on-your-device": 19,
  "app-pattern:internal-tool": 13, "stage:prototype": 24, "stage:regular-use-reported": 8, "information:financial-information": 7, "content-notices:strong-language": 1,
  "reuse-terms:reuse-terms-stated": 16, "organisation-type:agency": 5, "technique:lora-training": 2, "model-access:weights-downloadable": 3,
};
