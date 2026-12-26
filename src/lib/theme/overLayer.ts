/* RP-08: the layer a whole window opens over. Start a post is a window of the page (`LAYER.window`), but it can be asked for from a full
   screen viewer, which stands higher than that. Whatever holds the window says so once, here, and the window, its sheet and the question it
   asks all stand on it. A viewer's comments say so too, for what a comment's work opens. Nothing says so: they stand where they always did. */

import { createContext, useContext } from "react";

export const OverLayerContext = createContext<number | undefined>(undefined);
export const useOverLayer = (): number | undefined => useContext(OverLayerContext);

/** Where a full screen viewer stands: over the page, or over the viewer and the sheet it was opened from. */
export const useViewerLayer = (): number => useOverLayer() ?? 60;
