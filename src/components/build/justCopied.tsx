/* CN-12: after Copy, "Share what you got" beside it for one minute: it opens a comment with an output from that step attached.

   The page that copies says which step was copied (`useJustCopied`); a tile or a window reads whether it is theirs. A page without it
   (the composer) draws nothing. Only the reader who copied sees it, and only here. */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { buttonStyle } from "@/lib/theme/controls";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, textStep } from "@/lib/theme/type";

import { useStepWindowKit } from "./stepWindowKit";

export const SHARE_COPY = { share: "Share what you got" } as const;
export const SHARE_FOR_MS = 60_000;

interface JustCopied {
  id: string | null;
  copied: (id: string) => void;
  done: () => void;
}

const Context = createContext<JustCopied | null>(null);

export function JustCopiedProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const done = useCallback(() => {
    clearTimeout(timer.current);
    setId(null);
  }, []);
  const copied = useCallback((next: string) => {
    clearTimeout(timer.current);
    setId(next);
    timer.current = setTimeout(() => setId(null), SHARE_FOR_MS);
  }, []);
  const value = useMemo(() => ({ id, copied, done }), [id, copied, done]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** Say that a step was copied. Does nothing where no page listens. */
export const useSayCopied = (): ((id: string) => void) => useContext(Context)?.copied ?? NOTHING;
const NOTHING = () => undefined;

const link: CSSProperties = { ...buttonStyle("link"), fontFamily: FIGTREE, fontSize: textStep.meta, fontWeight: 500, lineHeight: "20px", minHeight: 0, padding: 0, color: t.text2, textDecoration: "underline", textUnderlineOffset: 3, whiteSpace: "nowrap" };

/** Whether `id` was just copied here and its output can be shared. */
export function useCanShare(id: string): boolean {
  const just = useContext(Context);
  const share = useStepWindowKit()?.onShareOutput;
  return Boolean(share) && just?.id === id;
}

export function ShareWhatYouGot({ id, onOpen }: { id: string; onOpen?: () => void }) {
  const just = useContext(Context);
  const share = useStepWindowKit()?.onShareOutput;
  if (!just || just.id !== id || !share) return null;
  return (
    <button
      type="button"
      data-testid="share-what-you-got"
      onClick={(event) => {
        event.stopPropagation();
        just.done();
        onOpen?.();
        share(id);
      }}
      style={link}
    >
      {SHARE_COPY.share}
    </button>
  );
}
