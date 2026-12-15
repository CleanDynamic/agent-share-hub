/*
   WD-03: a text box is as tall as its text and never scrolls inside. Where the browser has `field-sizing: content` it does
   the work; where it doesn't, `useGrowingArea` measures `scrollHeight` on every change and on first draw. `GrowArea` is a
   textarea that calls the hook, for every window box that is not `FieldArea`.
*/
import { useCallback, useEffect, useLayoutEffect, useRef, type CSSProperties, type Ref, type TextareaHTMLAttributes } from "react";

/** Four lines of 20 and the padding and edges of `areaStyle` and `typedArea`: the least any window box is. */
export const AREA_MIN_LINES = 4;
export const AREA_LINE = 20;
export const AREA_MIN_HEIGHT = AREA_MIN_LINES * AREA_LINE + 2 * 8 + 2;

/** What makes a box grow: no handle, no inner scroll, sized by its content where the browser can. */
export const GROWS: CSSProperties = { resize: "none", overflow: "hidden", fieldSizing: "content" } as CSSProperties;

const supportsFieldSizing = (): boolean => typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("field-sizing", "content");

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Size `node` to its text: its content height plus the edges, never below the CSS minimum. */
export function growTo(node: HTMLTextAreaElement | null): void {
  if (!node || supportsFieldSizing()) return;
  node.style.height = "auto";
  const edges = node.offsetHeight - node.clientHeight;
  node.style.height = `${node.scrollHeight + edges}px`;
}

/** The caret at the end of the text (where typing happens) is kept inside the body's visible edge: the nearest scroll parent moves, the window doesn't. */
export function keepCaretInView(node: HTMLTextAreaElement): void {
  if (document.activeElement !== node || node.selectionStart !== node.value.length) return;
  node.scrollIntoView?.({ block: "nearest" });
}

/** Keep the textarea in `ref` as tall as its text, on first draw, on every change of `value` and when its width changes. */
export function useGrowingArea(ref: { current: HTMLTextAreaElement | null }, value?: string): void {
  useIsoLayoutEffect(() => {
    growTo(ref.current);
  }, [ref, value]);
  useEffect(() => {
    const node = ref.current;
    if (!node || supportsFieldSizing() || typeof ResizeObserver === "undefined") return;
    let width = node.offsetWidth;
    const watch = new ResizeObserver(() => {
      if (node.offsetWidth === width) return;
      width = node.offsetWidth;
      growTo(node);
    });
    watch.observe(node);
    return () => watch.disconnect();
  }, [ref]);
  useEffect(() => {
    const node = ref.current;
    if (!node || supportsFieldSizing()) return;
    const on = () => {
      growTo(node);
      keepCaretInView(node);
    };
    node.addEventListener("input", on);
    return () => node.removeEventListener("input", on);
  }, [ref]);
}

export interface GrowAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  ref?: Ref<HTMLTextAreaElement>;
}

/** A textarea that grows with its text. Takes the place of a raw `<textarea>` in a window. */
export function GrowArea({ ref, style, onInput, value, ...rest }: GrowAreaProps) {
  const own = useRef<HTMLTextAreaElement | null>(null);
  const set = useCallback(
    (node: HTMLTextAreaElement | null) => {
      own.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) (ref as { current: HTMLTextAreaElement | null }).current = node;
    },
    [ref],
  );
  useGrowingArea(own, typeof value === "string" ? value : undefined);
  return (
    <textarea
      {...rest}
      ref={set}
      value={value}
      onInput={(event) => {
        growTo(event.currentTarget);
        onInput?.(event);
      }}
      style={{ ...style, ...GROWS }}
    />
  );
}
