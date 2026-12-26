/* RP-06: something that can't be undone asks once, and says what stays, in the small window every removal on the site asks in. RP-09: taking
   work out of a post asks the same way. */

import { useIsPhone } from "@/components/shell/useMinWidth";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { RecipeButton } from "@/pages/site/compose/modalRecipes";
import { DangerButton, SmallWindow } from "@/pages/site/compose/removePieces";

export interface AskOnceProps {
  /** The question. */
  ask: string;
  /** What stays. */
  line: string;
  /** What the button does, in one word. */
  button: string;
  testId: string;
  onYes: () => void;
  onClose: () => void;
}

export default function AskOnce({ ask, line, button, testId, onYes, onClose }: AskOnceProps) {
  const phone = useIsPhone();
  return (
    <SmallWindow
      open
      onClose={onClose}
      title={ask}
      body={line}
      testId={testId}
      buttons={
        <>
          <RecipeButton small={!phone} phone={phone} onClick={onClose}>
            {REPOST_COPY.thread.cancel}
          </RecipeButton>
          <DangerButton phone={phone} onClick={onYes}>
            {button}
          </DangerButton>
        </>
      }
    />
  );
}
