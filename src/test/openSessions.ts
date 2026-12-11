// BP-03: on the build page every session starts folded. A test about what an open session shows opens them all first,
// as a reader would, one chevron at a time.
import { fireEvent } from "@testing-library/react";

export function openSessions(root: ParentNode = document) {
  for (const chevron of Array.from(root.querySelectorAll<HTMLButtonElement>('[data-testid="session-head"] button[aria-label^="Expand Session"]'))) fireEvent.click(chevron);
}
