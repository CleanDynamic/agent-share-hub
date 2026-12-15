// WD-02 (A-17, A-19): the text-style census. Walks a rendered window and lists every distinct text style by the inline
// size, weight, colour and face that set it. A window may carry six (Decision 1) and none at weight 600. Text inside a
// button, a tab or a link is a control's label and is counted by the control recipe, not here.

export interface TextStyleFound {
  /** `15/400 var(--text)` or `13/400 mono var(--text)`. */
  readonly key: string;
  readonly size: string;
  readonly weight: string;
  readonly colour: string;
  readonly mono: boolean;
  /** A few words the style was found on. */
  readonly sample: string;
}

/** The nearest inline value of a property on the element or an ancestor below `root`. */
function inherited(el: HTMLElement, root: HTMLElement, read: (style: CSSStyleDeclaration) => string): string {
  for (let node: HTMLElement | null = el; node && node !== root.parentElement; node = node.parentElement) {
    const value = read(node.style);
    if (value) return value;
  }
  return "";
}

export function textStylesIn(root: HTMLElement): TextStyleFound[] {
  const found = new Map<string, TextStyleFound>();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = (node.textContent ?? "").trim();
    const el = node.parentElement;
    if (!text || !el) continue;
    if (el.closest("button, [role='button'], [role='tab'], a, [data-tag], script, style, [aria-hidden='true']")) continue;
    const size = inherited(el, root, (s) => s.fontSize);
    const weight = inherited(el, root, (s) => s.fontWeight) || "400";
    const colour = inherited(el, root, (s) => s.color);
    const face = inherited(el, root, (s) => s.fontFamily);
    const mono = /mono/i.test(face);
    const key = `${size || "inherit"}/${weight}${mono ? " mono" : ""} ${colour || "inherit"}`;
    if (!found.has(key)) found.set(key, { key, size, weight, colour, mono, sample: text.slice(0, 40) });
  }
  return [...found.values()];
}
