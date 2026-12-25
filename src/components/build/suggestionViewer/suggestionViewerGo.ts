/* Inside the suggestion viewer: goes to a suggestion of the same build in place of opening a second viewer. True when it did. The step
   viewer it opens above it lists the step's suggestions, and a press on one comes back to this viewer (VW-02). */

import { createContext, useContext } from "react";

const Go = createContext<((slug: string, comment: string) => boolean) | null>(null);
export const SuggestionViewerGoProvider = Go.Provider;
export const useSuggestionViewerGo = () => useContext(Go);
