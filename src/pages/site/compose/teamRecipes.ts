/* AG-08: the measures of a team's sentences (`06-proposed-team.jpg`): a sentence 15 on a 30 line, so a chip of 24 sits in it with
   air above and below; a chip on the control fill, radius 6, 13 medium; a line of the control border over each, the first too. A phone's chip is a 44 target. */

import type { CSSProperties } from "react";

import { size, space } from "@/lib/theme/space";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";

import { text } from "./refinedStyles";

export const SENTENCE: CSSProperties = { ...text(textStep.body, 400, t.text), lineHeight: "30px", margin: 0, flexGrow: 1, minWidth: 0, overflowWrap: "anywhere" };
export const SENTENCE_ROW: CSSProperties = { borderTop: `1px solid ${t.controlBorder}`, padding: `${space[1]}px 0`, minWidth: 0 };
export const SENTENCE_EDIT: CSSProperties = { display: "flex", flexDirection: "column", gap: space[2], padding: `${space[2]}px 0 ${space[3]}px`, minWidth: 0 };
export const CHIP = (phone: boolean): CSSProperties => ({
  ...text(textStep.meta, 500, t.text),
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: phone ? size.touch : space[6],
  // A session's number is one digit, and is pressed like any other chip.
  minWidth: phone ? size.touch : space[6],
  maxWidth: "100%",
  padding: `0 ${space[2]}px`,
  border: 0,
  borderRadius: r.control,
  background: t.control,
  textAlign: "left",
  cursor: "pointer",
  verticalAlign: "baseline",
  ...(phone ? { margin: `${space[1]}px 0` } : null),
});
export const ADD_START = (phone: boolean): CSSProperties => ({ ...text(textStep.meta, 400, t.text2), alignSelf: "flex-start", minHeight: phone ? size.touch : size.controlSmall, padding: 0, border: 0, background: "transparent", cursor: "pointer" });
