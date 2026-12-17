// WD-02 Part 4: the A-checks, measured in the page. One `page.evaluate` per window returns JSON; `checks.json` holds it all.
import type { Page } from "@playwright/test";

export type Status = "holds" | "partly" | "open";

export interface Measured {
  window: string;
  width: number;
  checks: Record<string, { status: Status; detail: string }>;
}

/** Runs in the page. Returns raw measurements for the dialog; `judge` turns them into holds, partly or open. */
export function measureInPage(): Record<string, unknown> {
  const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
  if (!dialog) return { error: "no dialog" };
  const dr = dialog.getBoundingClientRect();
  const visible = (el: Element): boolean => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && parseFloat(cs.opacity) > 0;
  };
  const all = Array.from(dialog.querySelectorAll<HTMLElement>("*")).filter(visible);
  const px = (v: string) => parseFloat(v) || 0;
  const isControlLabel = (el: Element) => Boolean(el.closest("button, [role='button'], [role='tab'], a, [data-tag]"));

  /* A-11: the left edges of labels, fields and section heads, relative to the window. */
  const edgeEls = all.filter((el) => el.matches("label, dt, input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file]), textarea, select, [data-section-head]"));
  const edges = Array.from(new Set(edgeEls.map((el) => Math.round(el.getBoundingClientRect().left - dr.left)))).sort((a, b) => a - b);
  const clusters: number[] = [];
  for (const e of edges) if (!clusters.length || e - clusters[clusters.length - 1] > 2) clusters.push(e);

  /* A-14: each field's label above it, and the key widths of the fact rows. */
  const fields = all.filter((el) => el.matches("input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file]), textarea, select"));
  const labelOf = (field: HTMLElement): HTMLElement | null => {
    const id = field.id;
    const byFor = id ? dialog.querySelector<HTMLElement>(`label[for="${CSS.escape(id)}"]`) : null;
    if (byFor && visible(byFor)) return byFor;
    const by = field.getAttribute("aria-labelledby");
    const named = by ? document.getElementById(by.split(" ")[0]) : null;
    if (named && visible(named)) return named;
    const wrap = field.closest("label");
    return wrap && visible(wrap) ? wrap : null;
  };
  const notAbove: string[] = [];
  const unlabelled: string[] = [];
  const labels: string[] = [];
  for (const f of fields) {
    const name = f.getAttribute("aria-label") || f.getAttribute("name") || f.id || f.tagName;
    const lab = labelOf(f);
    if (!lab || lab === f.closest("label") && lab.contains(f) && !lab.querySelector("span")) {
      unlabelled.push(name);
      continue;
    }
    labels.push((lab.textContent ?? "").trim());
    const fr = f.getBoundingClientRect();
    const lr = lab.getBoundingClientRect();
    if (!(lr.bottom <= fr.top + 2 && Math.abs(lr.left - fr.left) <= 2)) notAbove.push(name);
  }
  const keyWidths = Array.from(new Set(all.filter((el) => el.tagName === "DT").map((el) => Math.round(el.getBoundingClientRect().width)))).sort((a, b) => a - b);

  /* A-15: a hint that repeats its label's words. A hint is a 13px `--label` line directly after a field's container. */
  const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3);
  const repeats: string[] = [];
  for (const f of fields) {
    const lab = labelOf(f);
    if (!lab) continue;
    const hint = (f.parentElement?.nextElementSibling ?? f.nextElementSibling) as HTMLElement | null;
    if (!hint || hint.children.length > 1 || hint.matches("input, textarea, select, button, label")) continue;
    const hw = words(hint.textContent ?? "");
    const lw = new Set(words(lab.textContent ?? ""));
    if (hw.length > 0 && lw.size > 0 && hw.every((w) => lw.has(w))) repeats.push(`${(lab.textContent ?? "").trim()} / ${(hint.textContent ?? "").trim()}`);
  }

  /* A-16: label pairs that differ by one word or a suffix. */
  const distinct = Array.from(new Set(labels.map((l) => l.toLowerCase()))).filter(Boolean);
  const pairs: string[] = [];
  for (let i = 0; i < distinct.length; i++)
    for (let j = i + 1; j < distinct.length; j++) {
      const a = distinct[i].split(/\s+/);
      const b = distinct[j].split(/\s+/);
      const same = a.filter((w) => b.includes(w)).length;
      const oneWord = Math.abs(a.length - b.length) <= 1 && same >= Math.max(a.length, b.length) - 1 && same >= 1 && a.length > 1;
      if (oneWord) pairs.push(`${distinct[i]} / ${distinct[j]}`);
    }

  /* A-17 and A-19: the text styles of visible text outside controls, and every text style's size and weight. */
  const walker = document.createTreeWalker(dialog, NodeFilter.SHOW_TEXT);
  const styles = new Map<string, string>();
  const small: string[] = [];
  const heavy: string[] = [];
  const mono: string[] = [];
  const sameRow: string[] = [];
  const rowKey = new Map<string, { key: string; text: string }>();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = (n.textContent ?? "").trim();
    const el = n.parentElement;
    if (!text || !el || !visible(el) || el.closest("script, style, [aria-hidden='true']")) continue;
    const cs = getComputedStyle(el);
    const size = px(cs.fontSize);
    const weight = cs.fontWeight;
    const isMono = /mono/i.test(cs.fontFamily);
    const tag = Boolean(el.closest("[data-tag]"));
    if (size < (tag ? 11 : 12)) small.push(`${size}px ${text.slice(0, 24)}`);
    if (weight !== "400" && weight !== "500") heavy.push(`${weight} ${text.slice(0, 24)}`);
    if (isMono && !/^[\w@./:#%·\-\s,()+]*$/.test(text)) mono.push(text.slice(0, 30));
    else if (isMono && /^[A-Za-z][a-z]+( [A-Za-z][a-z]+){2,}$/.test(text)) mono.push(text.slice(0, 30));
    if (!isControlLabel(el)) {
      const key = `${size}/${weight}${isMono ? " mono" : ""} ${cs.color}`;
      if (!styles.has(key)) styles.set(key, text.slice(0, 24));
      const top = Math.round(el.getBoundingClientRect().top / 2) * 2;
      const role = el.tagName === "DT" || el.tagName === "LABEL" ? "key" : "value";
      const row = `${top}`;
      const prior = rowKey.get(`${row}/${role}`);
      if (!prior) rowKey.set(`${row}/${role}`, { key, text });
    }
  }
  for (const [k, v] of rowKey) {
    if (!k.endsWith("/key")) continue;
    const other = rowKey.get(k.replace("/key", "/value"));
    if (other && other.key === v.key) sameRow.push(`${v.text.slice(0, 20)} / ${other.text.slice(0, 20)}`);
  }

  /* A-21, A-22, A-25: the controls. */
  const controls = all.filter((el) => el.matches("button, input:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]), select, textarea, [role=button], [role=radio], [role=switch], [role=tab], [role=combobox]") && !el.closest("[aria-hidden='true']"));
  const heights: Array<{ headline: boolean; what: string; h: number; w: number; iconOnly: boolean; inHeader: boolean; radius: number; kind: string; bare?: boolean }> = [];
  for (const el of controls) {
    const r = el.getBoundingClientRect();
    if (r.height <= 2 || r.width <= 2) continue; /* a visually hidden input (a radio or checkbox the choice draws itself) */
    const cs = getComputedStyle(el);
    const iconOnly = !(el.textContent ?? "").trim() && !(el instanceof HTMLInputElement) && !(el instanceof HTMLTextAreaElement) && !(el instanceof HTMLSelectElement);
    const inHeader = Boolean(el.closest('[data-testid="modal-header"], [data-testid="window-header"], header'));
    const tl = cs.borderTopLeftRadius;
    heights.push({
      headline: el instanceof HTMLInputElement && px(cs.fontSize) >= 20,
      what: (el.getAttribute("aria-label") || el.textContent || (el as HTMLInputElement).name || el.tagName).trim().slice(0, 28),
      h: Math.round(r.height * 10) / 10,
      w: Math.round(r.width * 10) / 10,
      iconOnly,
      inHeader,
      radius: tl.endsWith("%") ? (parseFloat(tl) / 100) * Math.min(r.width, r.height) : px(tl),
      /* WD-15: a text button or link draws no box (no fill, no edge, no shadow), so it has no shape to check against 6px. */
      bare: (cs.backgroundColor === "rgba(0, 0, 0, 0)" || cs.backgroundColor === "transparent") && cs.boxShadow === "none" && px(cs.borderTopWidth) === 0,
      kind: el.tagName.toLowerCase() + (el.getAttribute("role") ? `[${el.getAttribute("role")}]` : ""),
    });
  }
  const rows = all.filter((el) => el.matches('[data-testid="field-row"]')).map((el) => Math.round(el.getBoundingClientRect().height));

  /* A-23: number fields against name fields. */
  const numberWidths = fields.filter((f) => f.matches("input[type=number], input[inputmode=numeric]")).map((f) => Math.round(f.getBoundingClientRect().width));
  const textWidths = fields.filter((f) => f.matches("input[type=text], input:not([type])")).map((f) => Math.round(f.getBoundingClientRect().width));

  return { dialogWidth: Math.round(dr.width), clusters, notAbove, unlabelled, keyWidths, repeats, pairs, styles: Array.from(styles.entries()), small, heavy, mono, sameRow, heights, rows, numberWidths, textWidths };
}

export interface Ctl { headline: boolean; what: string; h: number; w: number; iconOnly: boolean; inHeader: boolean; radius: number; kind: string; bare?: boolean }
export interface Raw {
  error?: string;
  dialogWidth: number;
  clusters: number[];
  notAbove: string[];
  unlabelled: string[];
  keyWidths: number[];
  repeats: string[];
  pairs: string[];
  styles: Array<[string, string]>;
  small: string[];
  heavy: string[];
  mono: string[];
  sameRow: string[];
  heights: Ctl[];
  rows: number[];
  numberWidths: number[];
  textWidths: number[];
}

/** Turns the raw measurements into a status per check. */
export function judge(raw: Raw, width: number, windowName: string): Measured {
  const checks: Measured["checks"] = {};
  if (raw.error) {
    for (const k of ["A-11", "A-14", "A-15", "A-16", "A-17", "A-18", "A-19", "A-20", "A-21", "A-22", "A-23", "A-25"]) checks[k] = { status: "open", detail: raw.error };
    return { window: windowName, width, checks };
  }
  const set = (k: string, status: Status, detail: string) => (checks[k] = { status, detail });
  set("A-11", raw.clusters.length <= 1 ? "holds" : raw.clusters.length === 2 ? "partly" : "open", `left edges at ${raw.clusters.join(", ")}`);
  const bad = raw.notAbove.length + raw.unlabelled.length;
  const keys = raw.keyWidths.length;
  set("A-14", bad === 0 && keys <= 1 ? "holds" : bad <= 1 && keys <= 2 ? "partly" : "open", `${raw.notAbove.length} label not above (${raw.notAbove.slice(0, 3).join("; ")}), ${raw.unlabelled.length} without a visible label (${raw.unlabelled.slice(0, 3).join("; ")}), fact key widths ${raw.keyWidths.join(", ") || "none"}`);
  set("A-15", raw.repeats.length === 0 ? "holds" : raw.repeats.length === 1 ? "partly" : "open", raw.repeats.join(" | ") || "no hint repeats its label");
  set("A-16", raw.pairs.length === 0 ? "holds" : raw.pairs.length === 1 ? "partly" : "open", raw.pairs.join(" | ") || "no pair differs by one word");
  const n = raw.styles.length;
  set("A-17", n <= 6 ? "holds" : n === 7 ? "partly" : "open", `${n} styles: ${raw.styles.map((s: [string, string]) => s[0]).join("; ")}`);
  set("A-18", raw.sameRow.length === 0 ? "holds" : raw.sameRow.length <= 2 ? "partly" : "open", raw.sameRow.join(" | ") || "no key and value share a style on one line");
  const a19 = raw.small.length + raw.heavy.length;
  set("A-19", a19 === 0 ? "holds" : raw.heavy.length === 0 && raw.small.length <= 2 ? "partly" : "open", `${raw.small.length} text under 12px (${raw.small.slice(0, 3).join("; ")}), ${raw.heavy.length} off weights 400 and 500 (${raw.heavy.slice(0, 3).join("; ")})`);
  set("A-20", raw.mono.length === 0 ? "holds" : raw.mono.length <= 2 ? "partly" : "open", raw.mono.join(" | ") || "mono only on code, names, ids and counts");
  /* A row (a tile or a disclosure that spans the window, or one 48 or more high) is checked as a row, not as a control. A small button
     inside a row or a card header is 24 (the refined look's small button), and so is an icon button in a row. */
  const isRow = (c: Ctl) => c.h >= 48 || c.w >= raw.dialogWidth * 0.8;
  const smallOk = width === 390 ? 44 : 24;
  const wrong = raw.heights.filter((c: Ctl) => !isRow(c) && !c.headline && (c.iconOnly ? !(c.h === 24 || c.h === 32 || c.h === 44) : !(c.h === (width === 390 ? 44 : 32) || c.h === smallOk)) && c.kind !== "textarea" && !/\[radio\]|\[switch\]/.test(c.kind));
  const rowsShort = raw.rows.filter((h: number) => h < 48).length;
  set("A-21", wrong.length === 0 && rowsShort === 0 ? "holds" : wrong.length <= 2 ? "partly" : "open", `${wrong.length} controls off 32 (${wrong.slice(0, 4).map((c: Ctl) => `${c.what} ${c.h}`).join("; ")}), ${rowsShort} rows under 48`);
  const small = raw.heights.filter((c: Ctl) => c.h < 44 || (c.iconOnly && c.w < 44));
  if (width === 390) set("A-22", small.length === 0 ? "holds" : small.length <= 2 ? "partly" : "open", `${small.length} controls under 44 (${small.slice(0, 4).map((c: Ctl) => `${c.what} ${c.w}x${c.h}`).join("; ")})`);
  const off = raw.heights.filter((c: Ctl) => !isRow(c) && !c.bare && c.kind !== "textarea" && Math.abs(c.radius - 6) > 0.6);
  const pills = raw.heights.filter((c: Ctl) => c.radius >= c.h / 2 - 0.5);
  set("A-25", off.length === 0 && pills.length === 0 ? "holds" : pills.length === 0 && off.length <= 2 ? "partly" : "open", `${off.length} off 6px (${off.slice(0, 4).map((c: Ctl) => `${c.what} ${c.radius}`).join("; ")}), ${pills.length} pills (${pills.slice(0, 4).map((c: Ctl) => `${c.what} ${c.radius}/${c.h}`).join("; ")})`);
  const widest = raw.numberWidths.length ? Math.max(...raw.numberWidths) : 0;
  const narrowestText = raw.textWidths.length ? Math.min(...raw.textWidths) : Infinity;
  set("A-23", widest < narrowestText ? "holds" : "open", `number fields ${raw.numberWidths.join(", ") || "none"}; name fields ${raw.textWidths.join(", ") || "none"}`);
  return { window: windowName, width, checks };
}

export const measure = (page: Page): Promise<Raw> => page.evaluate(measureInPage) as unknown as Promise<Raw>;
