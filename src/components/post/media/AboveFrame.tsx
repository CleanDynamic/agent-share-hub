/* AboveFrame (RP-08): round anything in a viewer that opens something over it: a menu, a sheet, a copy, another viewer. What opens is drawn
   above the page and is still inside the viewer for React, so what is pressed or typed there would reach the viewer's frame: a drag on it
   would move the step, and so would the arrow keys. A form there would post the box it was opened from, too. */

import type { ReactNode, SyntheticEvent } from "react";

const fromAbove = (event: SyntheticEvent) => !event.currentTarget.contains(event.target as Node);
const keep = (event: SyntheticEvent) => {
  if (fromAbove(event)) event.stopPropagation();
};

export function AboveFrame({ children, keys = [] }: { children: ReactNode; /** Keys pressed on what is here that are its own, and not the frame's. */ keys?: readonly string[] }) {
  return (
    <div
      style={{ display: "contents" }}
      onKeyDown={(event) => {
        if (fromAbove(event) || keys.includes(event.key)) event.stopPropagation();
      }}
      onPointerDown={keep}
      onPointerMove={keep}
      onPointerUp={keep}
      onClick={keep}
      onSubmit={keep}
    >
      {children}
    </div>
  );
}
