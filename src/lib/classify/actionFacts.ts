/* CL-06: the shape and the words of what a result can do outside the build. PURE, and light: the record, the cards and the
   filters read this, never the reader of the tiles (`actions.ts`). */

export const ACTION_GROUPS = ["sends-messages", "changes-files-or-records", "spends-money", "controls-devices", "reads-the-web", "other"] as const;
export type ActionGroup = (typeof ACTION_GROUPS)[number];
/** Reading the web is never consequential, and neither is an action nothing names. */
export const CONSEQUENTIAL: readonly ActionGroup[] = ["sends-messages", "changes-files-or-records", "spends-money", "controls-devices"];

export const APPROVALS = ["before", "without", "unknown"] as const;
export type ActionApproval = (typeof APPROVALS)[number];

/** One kind of action, whether a person approves it, and the tiles that show it. */
export interface ActionFact {
  group: ActionGroup;
  approval: ActionApproval;
  from: string[];
}

export const ACTION_COPY = {
  group: {
    "sends-messages": "Sends messages",
    "changes-files-or-records": "Changes files or records",
    "spends-money": "Spends money",
    "controls-devices": "Controls devices",
    "reads-the-web": "Reads the web",
    other: "Other actions",
  } satisfies Record<ActionGroup, string>,
  without: {
    "sends-messages": "Can send messages without approval",
    "changes-files-or-records": "Can change files or records without approval",
    "spends-money": "Can spend money without approval",
    "controls-devices": "Can control devices without approval",
  } as Partial<Record<ActionGroup, string>>,
  sendsNothing: "Sends nothing",
} as const;

/** Each consequential action no person approves, as its line: the builder's window, and a card's notice (Decision 13). */
export const withoutApprovalLines = (actions: readonly ActionFact[] | undefined): string[] =>
  (actions ?? []).flatMap((fact) => (fact.approval === "without" && ACTION_COPY.without[fact.group] ? [ACTION_COPY.without[fact.group] as string] : []));
