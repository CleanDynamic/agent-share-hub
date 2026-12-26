/* RP-06: a delete asks once, and says what stays, in the small window every removal on the site asks in. */

import { useIsPhone } from "@/components/shell/useMinWidth";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { RecipeButton } from "@/pages/site/compose/modalRecipes";
import { DangerButton, SmallWindow } from "@/pages/site/compose/removePieces";

const COPY = REPOST_COPY.thread;

export default function DeletePost({ thread, onDelete, onClose }: { /** The whole thread goes, or the one post. */ thread: boolean; onDelete: () => void; onClose: () => void }) {
  const phone = useIsPhone();
  return (
    <SmallWindow
      open
      onClose={onClose}
      title={thread ? COPY.askThread : COPY.askPost}
      body={COPY.askLine}
      testId="delete-post"
      buttons={
        <>
          <RecipeButton small={!phone} phone={phone} onClick={onClose}>
            {COPY.cancel}
          </RecipeButton>
          <DangerButton phone={phone} onClick={onDelete}>
            {COPY.delete}
          </DangerButton>
        </>
      }
    />
  );
}
