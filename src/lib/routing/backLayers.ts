// RP-07: the browser's Back, and a phone's, closes what is open over a page one layer at a time: a list, then the comments' sheet, then the
// session, then the page.
//
// HOW. Each open layer has one entry of its own in the browser's history, at the page's own address and with the router's own state, so
// nothing about the page changes. Back lands on the entry under it, and the top layer closes. A layer that closes any other way (Close,
// Escape, a choice) takes its entry with it. What is counted is how many layers are open, not which: a layer that replaces another uses
// the entry that is there.
//
// The router never hears a move between two of these entries: it is the same page, and hearing one would have it scroll and move focus. A link
// followed from inside a layer goes on from where it is, and leaves the entry behind it.

import { useLayoutEffect, useRef } from "react";

interface Layer {
  close: () => void;
}

/** What marks an entry as ours: how many layers it stands for, and which page's time it was made in. */
interface Mark {
  layers: number;
  of: string;
}

const KEY = "backLayers";
/** This page load's own: an entry kept from before a reload stands for nothing. */
const TIME = Math.random().toString(36).slice(2);

const open: Layer[] = [];
/** The entries of ours under the reader now. */
let entries = 0;
/** Moves we made ourselves and have not heard back about, and the address they were made from. */
let ours = 0;
let from = "";
/** The router's own count of where the reader is, as last heard: what tells Back from Forward. */
let lastAt = 0;
let settling = false;

const marked = (state: unknown): number => {
  const mark = (state as { [KEY]?: Mark } | null)?.[KEY];
  return mark?.of === TIME ? mark.layers : 0;
};

const placeOf = (state: unknown): number => Number((state as { idx?: number } | null)?.idx ?? 0);

function onPop(event: PopStateEvent) {
  const at = marked(event.state);
  if (ours > 0) {
    ours -= 1;
    entries = at;
    lastAt = placeOf(event.state);
    // The page changed in the moment between: the move was the page's after all, and the router has to hear it.
    if (window.location.href !== from) return;
    event.stopImmediatePropagation();
    settle();
    return;
  }
  if (entries === 0) {
    // Back to a page from one that a link in a layer went to: the layer is gone, so its entry is stepped over once the page is there.
    if (at > 0 && placeOf(event.state) < lastAt) window.setTimeout(() => stepBack(-at), 0);
    lastAt = placeOf(event.state);
    return;
  }
  // Back from an entry of ours, to one that stands for fewer layers.
  if (at >= entries) return;
  entries = at;
  event.stopImmediatePropagation();
  // RP-10: one Back closes one layer, the top one. Pressed as a layer opens, it can land on an entry further down: the browser had set off
  // before the new one was made. What is under the top layer stays, and is given its entry again.
  if (open.length > at) open.pop()?.close();
  settle();
}

/** A move of our own, which nobody hears. */
function stepBack(by: number) {
  ours += 1;
  from = window.location.href;
  window.history.go(by);
}

function sync() {
  settling = false;
  if (ours > 0) return;
  // A link was followed: the entries are behind the new page, and stand for nothing now.
  if (entries > 0 && marked(window.history.state) === 0) {
    entries = 0;
    lastAt = placeOf(window.history.state);
  }
  if (open.length > entries) {
    for (let layers = entries + 1; layers <= open.length; layers += 1) {
      window.history.pushState({ ...(window.history.state as object | null), [KEY]: { layers, of: TIME } satisfies Mark }, "");
    }
    entries = open.length;
  } else if (open.length < entries) {
    stepBack(open.length - entries);
  }
}

/** After everything that opens and closes together has: one layer in another's place is no change. */
function settle() {
  if (settling) return;
  settling = true;
  window.setTimeout(sync, 0);
}

/* From the start, and App.tsx reads this file before the router is drawn: Chromium calls the window's own listeners in the order they were
   added, `capture` or not, so one added later would hear a move after the router had. */
if (typeof window !== "undefined") window.addEventListener("popstate", onPop, true);

/** Count something as open until what this answers is called. */
export function openLayer(layer: Layer): () => void {
  open.push(layer);
  settle();
  return () => {
    const at = open.indexOf(layer);
    if (at >= 0) open.splice(at, 1);
    settle();
  };
}

/** While it is mounted, and `on`, Back closes it: from the moment it is drawn, so a Back as quick as that is still for it. */
export function useBackCloses(close: () => void, on = true): void {
  const held = useRef(close);
  held.current = close;
  useLayoutEffect(() => (on ? openLayer({ close: () => held.current() }) : undefined), [on]);
}
