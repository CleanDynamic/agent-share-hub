// AG-08 P5: how a team worked together, one sentence a line, under its tile and in its panel. The builder presses a sentence to edit
// it (`onEdit`); a reader reads it. What nobody said is never drawn.
import type { CSSProperties } from "react";

import { TextButton } from "@/pages/site/compose/composeControls";
import { TEAM_WORK_COPY, teamSentences } from "@/lib/build/teamLinks";
import { stepTitle, type Step } from "@/lib/build/graph";
import { textStep } from "@/lib/theme/type";
import { t } from "@/lib/theme/tokens";
import { text } from "@/pages/site/compose/refinedStyles";

const LINE: CSSProperties = { ...text(textStep.body, 400, t.text), margin: 0, overflowWrap: "anywhere", textAlign: "left" };

export const SENTENCES_COPY = { edit: (sentence: string) => `Edit: ${sentence}` } as const;

/** A team's sentences as its step says them. */
export function sentencesOfStep(team: Step): string[] {
  const agents = team.children.filter((child) => child.kind === "agent");
  return teamSentences(team.teamWork, agents.map((agent) => agent.id), (id) => {
    const agent = agents.find((entry) => entry.id === id);
    return agent ? stepTitle(agent) : null;
  });
}

export function TeamSentences({ sentences, onEdit, phone = false, style }: { sentences: readonly string[]; onEdit?: () => void; phone?: boolean; style?: CSSProperties }) {
  if (sentences.length === 0) return null;
  return (
    <ul data-testid="team-sentences" aria-label={TEAM_WORK_COPY.what} style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 4, minWidth: 0, ...style }}>
      {sentences.map((sentence, at) => (
        <li key={at} data-testid="team-sentence">
          {onEdit ? (
            <TextButton
              target={phone}
              aria-label={SENTENCES_COPY.edit(sentence)}
              onClick={(event) => {
                event.stopPropagation();
                onEdit();
              }}
              style={LINE}
            >
              {sentence}
            </TextButton>
          ) : (
            <p style={LINE}>{sentence}</p>
          )}
        </li>
      ))}
    </ul>
  );
}
