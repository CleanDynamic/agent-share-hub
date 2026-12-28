// usePlayer: a sound's or a video's play, pause, time and place, for the viewer's own controls (VW-03 Part 2). It stops when the item
// leaves the screen.

import { useEffect, useRef, useState } from "react";

export function usePlayer<E extends HTMLMediaElement>(live: boolean) {
  const el = useRef<E | null>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [length, setLength] = useState(0);
  useEffect(() => {
    if (!live) el.current?.pause();
  }, [live]);
  return {
    el,
    playing,
    at,
    length,
    /** What the media element is given. */
    on: {
      onPlay: () => setPlaying(true),
      onPause: () => setPlaying(false),
      onEnded: () => setPlaying(false),
      onTimeUpdate: () => setAt(el.current?.currentTime ?? 0),
      onDurationChange: () => setLength(Number.isFinite(el.current?.duration) ? (el.current?.duration ?? 0) : 0),
    },
    toggle: () => {
      const media = el.current;
      if (!media) return;
      // A browser that will not play leaves the button as it is.
      if (media.paused) void media.play()?.catch(() => setPlaying(false));
      else media.pause();
    },
    seek: (to: number) => {
      if (el.current) el.current.currentTime = to;
      setAt(to);
    },
  };
}
