import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/brand/Button";
import { normaliseQuery, SEARCH_MAX } from "@/lib/build/search";
import type { FoundGroup } from "@/lib/search/headerResults";
import { r } from "@/lib/theme/radius";
import { t, tokenAlpha } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";
import { isTypingTarget } from "./HeaderSearch";
import { SITE_NAV } from "./siteNav";

/** CN-08 H32: finds what the typed words match, in groups. Absent (the compare pages): the panel is Search and Jump to alone. */
export type FindResults = (query: string) => Promise<FoundGroup[]>;

interface Option {
  heading: string;
  label: string;
  href: string;
  line: string | null;
  kind: "search" | "found" | "jump";
}

const CUT = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;

/** Typing waits this long before anything is asked, as the phone's search does. */
const TYPE_WAIT_MS = 250;

export function HeaderJumpSearch({ signedIn, width = 272, initialValue = "", onSubmit, find }: { signedIn: boolean; width?: number; initialValue?: string; onSubmit: (query: string) => boolean | void; find?: FindResults }) {
  const navigate = useNavigate();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(initialValue);
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  /* Synth 16: a keyboard focus rings the well (2px --focus-ring, 2px off), the one ring every control shows; the input
     inside it draws none, so the ring is read where it is drawn. */
  const [keyboard, setKeyboard] = useState(false);
  /* The active option by its address: results arriving above it leave it where the reader put it. */
  const [activeHref, setActiveHref] = useState<string | null>(null);
  const [found, setFound] = useState<{ query: string; groups: FoundGroup[] } | null>(null);
  useEffect(() => setValue(initialValue), [initialValue]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || isTypingTarget(event.target)) return;
      event.preventDefault(); input.current?.focus();
    };
    const outside = (event: PointerEvent) => { if (event.target instanceof Node && !host.current?.contains(event.target)) setOpen(false); };
    window.addEventListener("keydown", key); document.addEventListener("pointerdown", outside);
    return () => { window.removeEventListener("keydown", key); document.removeEventListener("pointerdown", outside); };
  }, []);
  const tidy = normaliseQuery(value);
  useEffect(() => {
    if (!open || !tidy || !find) return;
    let live = true;
    const wait = window.setTimeout(() => void find(tidy).then((groups) => { if (live) setFound({ query: tidy, groups }); }, () => undefined), TYPE_WAIT_MS);
    return () => { live = false; window.clearTimeout(wait); };
  }, [open, tidy, find]);
  const groups = found && found.query === tidy ? found.groups : [];
  const destinations = [
    ...(signedIn ? [{ label: "Drafts", href: SITE_NAV.drafts }, { label: "Library", href: SITE_NAV.library }] : []),
    { label: "Builds", href: SITE_NAV.gallery }, { label: "OpenBuilds", href: SITE_NAV.openbuilds },
    ...(signedIn ? [{ label: "Activity", href: SITE_NAV.activity }, { label: "Messages", href: "/messages" }, { label: "Settings", href: SITE_NAV.settings }] : []),
  ].filter((item) => item.label.toLowerCase().includes(value.trim().toLowerCase()));
  const options: Option[] = [
    ...(tidy ? [{ heading: "Search", label: tidy, href: `/builds?q=${encodeURIComponent(tidy)}`, line: null, kind: "search" as const }] : []),
    ...groups.flatMap((group) => group.rows.map((row) => ({ ...row, heading: group.heading, kind: "found" as const }))),
    ...destinations.map((item) => ({ ...item, heading: "Jump to", line: null, kind: "jump" as const })),
  ];
  const active = options.findIndex((item) => item.href === activeHref);
  const activeId = open && active >= 0 ? `${id}-${active}` : undefined;
  useEffect(() => { if (activeId) document.getElementById(activeId)?.scrollIntoView?.({ block: "nearest" }); }, [activeId]);
  const choose = (index: number) => {
    const item = options[index]; if (!item) return;
    if (item.kind === "search") onSubmit(item.label); else navigate(item.href);
    setOpen(false); input.current?.blur();
  };
  return (
    <div ref={host} style={{ position: "relative", flexShrink: 1, minWidth: 140 }}>
      <form role="search" aria-label="Search builds" onSubmit={(event) => { event.preventDefault(); if (active >= 0) choose(active); else if (tidy) { onSubmit(tidy); setOpen(false); input.current?.blur(); } }} style={{ margin: 0 }}>
        <label data-ui="header-jump-search" style={{ display: "flex", alignItems: "center", gap: 8, width: focused ? 460 : width, maxWidth: "calc(100vw - 160px)", height: 40, padding: "0 8px 0 14px", boxSizing: "border-box", borderRadius: r.control, background: t.surface, boxShadow: `inset 0 0 0 1px ${focused ? t.brandAccent : t.fieldEdge}`, fontSize: 13, ...(focused && keyboard ? { outline: `2px solid ${t.focusRing}`, outlineOffset: 2 } : null) }}>
          <Search size={16} aria-hidden="true" style={{ flexShrink: 0, color: t.text2 }} />
          <input ref={input} role="combobox" type="search" aria-label="Search builds" aria-autocomplete="list" aria-expanded={open} aria-controls={`${id}-list`} aria-activedescendant={activeId} maxLength={SEARCH_MAX} placeholder="Search" className="placeholder:text-[color:var(--label)] !bg-transparent !border-0 focus-visible:!outline-0" value={value} onChange={(event) => { setValue(event.target.value); setOpen(true); setActiveHref(null); }} onFocus={(event) => { setFocused(true); setKeyboard(event.currentTarget.matches(":focus-visible")); setOpen(true); }} onBlur={() => { setFocused(false); setKeyboard(false); }} onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setOpen(true); setActiveHref(options[Math.max(0, Math.min(options.length - 1, active + (event.key === "ArrowDown" ? 1 : -1)))]?.href ?? null); }
            if (event.key === "Escape") { event.preventDefault(); if (open || value) { setValue(""); setOpen(false); setActiveHref(null); } else input.current?.blur(); }
          }} style={{ minWidth: 0, width: "100%", background: "transparent", outline: "none", border: 0, fontFamily: FIGTREE, fontSize: 13, fontWeight: 400, color: t.text }} />
          <span aria-hidden="true" style={{ fontFamily: DM_MONO, fontSize: 13, color: t.label, border: `1px solid ${t.controlBorder}`, borderRadius: 6, height: 24, minWidth: 24, boxSizing: "border-box", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>/</span>
        </label>
      </form>
      {open && <div id={`${id}-list`} role="listbox" aria-label="Jump to" style={{ position: "absolute", top: 44, left: 0, width: 460, maxWidth: "calc(100vw - 160px)", maxHeight: "calc(100vh - 80px)", overflowY: "auto", padding: "4px 0", boxSizing: "border-box", background: t.window, border: `1px solid ${t.windowBorder}`, borderRadius: r.window, boxShadow: t.windowShadow, zIndex: 50 }}>
        {options.map((item, index) => <div key={item.href}>
          {options[index - 1]?.heading !== item.heading && <div role="presentation" style={{ padding: "8px 12px 4px", fontFamily: FIGTREE, fontSize: 13, fontWeight: 500, color: t.text2 }}>{item.heading}</div>}
          <Button variant="ghost" size={32} role="option" id={`${id}-${index}`} aria-selected={active === index} onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => setActiveHref(item.href)} onClick={() => choose(index)} style={{ width: "100%", ...(item.line ? { height: 48 } : null), justifyContent: "flex-start", borderRadius: r.chip, padding: "0 12px", fontWeight: 400, background: active === index ? tokenAlpha("text", 0.019) : "transparent", outlineColor: t.brandAccent }}>
            {item.kind === "found" ? (
              <span style={{ minWidth: 0, display: "flex", flexDirection: "column", textAlign: "left" }}>
                <span style={{ ...CUT, fontSize: 15, lineHeight: "20px", color: t.text }}>{item.label}</span>
                {item.line ? <span style={{ ...CUT, fontSize: 13, lineHeight: "18px", color: t.label }}>{item.line}</span> : null}
              </span>
            ) : (
              <>{item.kind === "search" ? <Search size={16} /> : <ArrowRight size={16} />}<span>{item.label}</span><span style={{ marginLeft: "auto", fontFamily: DM_MONO, fontSize: 13, color: t.text2 }}>{item.kind === "search" ? "Search all builds" : item.href}</span></>
            )}
          </Button>
        </div>)}
        {options.length === 0 && <div style={{ padding: "8px 12px", fontFamily: FIGTREE, fontSize: 13, color: t.text2 }}>No match. Type 2 or more characters to search builds.</div>}
      </div>}
    </div>
  );
}