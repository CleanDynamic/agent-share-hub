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

/** The nearest ancestor that scrolls vertically: the window's body, or the phone sheet. */
export function scrollParentOf(node: HTMLElement): HTMLElement | null {
  for (let el = node.parentElement; el; el = el.parentElement) {
    const overflow = getComputedStyle(el).overflowY;
    if (overflow === "auto" || overflow === "scroll") return el;
  }
  return null;
}

/** Where the caret's line starts and ends inside the box, before any scrolling: the text before the caret laid out in a copy of the box. */
export function caretLineOf(node: HTMLTextAreaElement): { top: number; bottom: number } {
  const cs = getComputedStyle(node);
  const mirror = document.createElement("div");
  for (const key of ["boxSizing", "width", "fontFamily", "fontSize", "fontWeight", "letterSpacing", "lineHeight", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth", "tabSize"] as const) mirror.style[key] = cs[key];
  Object.assign(mirror.style, { position: "absolute", visibility: "hidden", top: "0", left: "-9999px", whiteSpace: "pre-wrap", overflowWrap: "anywhere", height: "auto" });
  mirror.textContent = node.value.slice(0, node.selectionStart);
  const marker = document.createElement("span");
  marker.textContent = "\u200b";
  mirror.appendChild(marker);
  document.body.appendChild(mirror);
  const line = parseFloat(cs.lineHeight) || 20;
  const top = marker.offsetTop;
  mirror.remove();
  return { top, bottom: top + line };
}

/** Where the caret's line ends, in the page's coordinates. */
const caretBottomOf = (node: HTMLTextAreaElement): number => node.getBoundingClientRect().top + parseFloat(getComputedStyle(node).borderTopWidth) + caretLineOf(node).bottom;

/** The caret's line is kept inside the body's visible edge (a little clear of its foot): the nearest scroller moves, the window doesn't. */
export function keepCaretInView(node: HTMLTextAreaElement): void {
  if (document.activeElement !== node) return;
  const parent = scrollParentOf(node);
  if (!parent) return;
  const clear = 8;
  const bottom = caretBottomOf(node) + clear;
  const view = parent.getBoundingClientRect();
  const top = bottom - (parseFloat(getComputedStyle(node).lineHeight) || 20) - clear;
  if (bottom > view.bottom) parent.scrollTop += bottom - view.bottom;
  else if (top < view.top) parent.scrollTop -= view.top - top;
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
    if (!node) return;
    // Also where `field-sizing` does the growing: the browser reveals the caret before the box has grown, so it is revealed again after.
    const on = () => {
      growTo(node);
      keepCaretInView(node);
      requestAnimationFrame(() => keepCaretInView(node));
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
