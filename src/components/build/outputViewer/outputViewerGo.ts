/* Inside the output viewer: a comment's output is shown in it, in place of a second viewer over the first (VW-03). True when it was. */

import { createContext, useContext } from "react";

import type { BuildComment } from "@/lib/social/types";

const Go = createContext<((slug: string, comment: BuildComment) => boolean) | null>(null);
export const OutputViewerGoProvider = Go.Provider;
export const useOutputViewerGo = () => useContext(Go);
