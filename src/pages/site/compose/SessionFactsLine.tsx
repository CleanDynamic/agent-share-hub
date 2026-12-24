/* LP-01 Part 2: the one facts line under a session's head: what `sessionFactsLine` says, then where its work was kept (the branch or folder,
   in the data font), the sessions it ran beside, each a link to its head, and "In the background". The full set stays in the session's window. */

import { Fragment, type ReactNode } from "react";

import { FACTS_COPY, type SessionBeside } from "@/lib/build/sessionFacts";
import { refTo } from "@/lib/build/thread";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, textStep } from "@/lib/theme/type";

import { TextButton } from "./composeControls";
import { DotLine } from "./refinedPieces";
import { text } from "./refinedStyles";
import { textLinkBox } from "./tileRecipes";

/** The link's target is 24 high and padded; pulled back so the sentence keeps its spaces and its line. */
const IN_LINE = { margin: `-3px -${space[1]}px` } as const;

export function SessionFactsLine({ facts, beside, phone, onGoTo }: { facts?: string; beside?: SessionBeside; phone: boolean; onGoTo?: (to: string) => void }) {
  const number = (session: SessionBeside["sessions"][number]): ReactNode =>
    onGoTo ? (
      <TextButton target={phone} underline style={{ ...textLinkBox(phone), ...(phone ? null : IN_LINE), ...text(textStep.meta, 500, t.text2) }} aria-label={`Session ${session.number}`} onClick={(event) => (event.stopPropagation(), onGoTo(refTo({ kind: "session", id: session.key })))}>
        {session.number}
      </TextButton>
    ) : (
      session.number
    );
  const sessions = beside?.sessions ?? [];
  const parts: { key: string; node: ReactNode }[] = [
    ...(facts ? [{ key: "facts", node: facts }] : []),
    ...(beside?.branch ? [{ key: "branch", node: <span data-testid="session-branch" style={{ fontFamily: DM_MONO, overflowWrap: "anywhere" }}>{beside.branch}</span> }] : []),
    ...(sessions.length > 0
      ? [{
          key: "beside",
          node: (
            <span data-testid="session-beside">
              {`${FACTS_COPY.ranBeside} ${sessions.length > 1 ? "Sessions" : "Session"} `}
              {sessions.map((session, at) => (
                <Fragment key={session.key}>
                  {at === 0 ? null : at === sessions.length - 1 ? " and " : ", "}
                  {number(session)}
                </Fragment>
              ))}
            </span>
          ),
        }]
      : []),
    ...(beside?.background ? [{ key: "background", node: FACTS_COPY.background }] : []),
  ];
  if (parts.length === 0) return null;
  return (
    <DotLine testId="facts-line">
      {parts.map(({ key, node }, at) => (
        <Fragment key={key}>
          {at > 0 ? " · " : null}
          {node}
        </Fragment>
      ))}
    </DotLine>
  );
}
