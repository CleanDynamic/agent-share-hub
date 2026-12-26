/* RP-06: a delete asks once, and says what stays. The site's own window: from 768 in the middle, below it a sheet. */

import { Button } from "@/components/brand/Button";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { ModalShell } from "@/pages/site/compose/ModalFrame";

const COPY = REPOST_COPY.thread;

export function DeletePost({ thread, onDelete, onClose }: { /** The whole thread goes, or the one post. */ thread: boolean; onDelete: () => void; onClose: () => void }) {
  const phone = useIsPhone();
  const size = phone ? 44 : 32;
  return (
    <ModalShell open onOpenChange={(open) => (open ? undefined : onClose())} title={thread ? COPY.askThread : COPY.askPost} subtitle={COPY.askLine} width={400} testId="delete-post">
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", padding: 16 }}>
        <Button variant="ghost" size={size} onClick={onClose}>
          {COPY.cancel}
        </Button>
        <Button variant="secondary" size={size} data-delete-post="" onClick={onDelete}>
          {COPY.delete}
        </Button>
      </div>
    </ModalShell>
  );
}

export default DeletePost;
