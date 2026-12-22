/* AG-07: the panel beside the list is drawn once to measure it and once in its columns, so what is inside it is made twice. This is
   what the two drawings share: which links were opened, and the word that the drawing now shows another tile (the old one fades out
   first, after the panel measured it). Outside that panel both do nothing beyond ordinary state. */

import { createContext, useContext, useLayoutEffect, useState } from "react";

export interface DetailsMeasured {
  opened: Set<string>;
  /** Another tile is drawn: its links start closed, and the panel measures again. */
  drawn: () => void;
}

export const DetailsMeasuredContext = createContext<DetailsMeasured | null>(null);

/** Whether one of the panel's links is open, kept while the panel measures itself again. */
export function useKeptOpen(key: string): [boolean, () => void] {
  const kept = useContext(DetailsMeasuredContext)?.opened;
  const [open, setOpen] = useState(() => kept?.has(key) ?? false);
  return [
    open,
    () => {
      if (open) kept?.delete(key);
      else kept?.add(key);
      setOpen(!open);
    },
  ];
}

/** Says which tile is drawn, once it is. */
export function useDrawnTile(id: string): void {
  const drawn = useContext(DetailsMeasuredContext)?.drawn;
  useLayoutEffect(() => drawn?.(), [id, drawn]);
}
