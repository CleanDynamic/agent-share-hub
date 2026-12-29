/* RE-13: Make this with my AI: the button and its menu, and the same rows inside a piece's own menu and Library's Carry on.
   Nothing is sent from here: a chat opens with the request in its box, and everything else is copied. */
import * as Menu from "@radix-ui/react-dropdown-menu";
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactElement } from "react";
import { toast } from "sonner";

import { useAuth } from "@/contexts/AuthContext";
import { copyText } from "@/lib/connect/copyText";
import type { TextPart } from "@/lib/making/wholeText";
import { listApps } from "@/lib/settings/apps";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { MenuContent } from "@/pages/site/compose/ComposeMenu";
import { menuItem, menuSurface } from "@/pages/site/compose/refinedStyles";

import { MAKE_COPY, makeChoices, type MakeChoice, type MakeWhat } from "./makeModel";

const BESIDE = { fontFamily: FIGTREE, fontSize: 13, lineHeight: "20px", color: t.label } as const;

export interface MakeSource {
  what: MakeWhat;
  /** Opens it on the page: a function where the page is, or its address from anywhere else. */
  follow: (() => void) | string;
  /** The whole text for an AI with no connector, in the parts it is pasted in. Read when it is asked for. */
  text: () => TextPart[] | Promise<TextPart[]>;
  /** "the band rules table, from step 2": what comes from elsewhere in the build. */
  alsoNeeds?: string | null;
}

/** The names of the tools this person has connected, asked for once the menu is opened. Signed out, or not answered: none. */
function useConnected(asked: boolean): readonly string[] {
  const { user } = useAuth();
  const apps = useQuery({
    queryKey: ["connected-tools", user?.id],
    queryFn: listApps,
    enabled: asked && Boolean(user),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  return apps.data?.state === "listed" ? apps.data.apps.map((app) => app.name) : [];
}

/** Copies one part and says so; with more to come, the note stays and copies the next. */
async function copyPart(parts: readonly TextPart[], index: number): Promise<void> {
  if (!parts[index] || !(await copyText(parts[index].text))) {
    toast.error(MAKE_COPY.copyFailed);
    return;
  }
  const more = index + 1 < parts.length;
  if (parts.length === 1) toast(MAKE_COPY.textCopied);
  else
    toast(MAKE_COPY.partCopied(index + 1, parts.length), {
      id: "make-parts",
      ...(more ? { duration: Infinity, closeButton: true, action: { label: MAKE_COPY.copyPart(index + 2), onClick: (event) => { event.preventDefault(); void copyPart(parts, index + 1); } } } : { duration: 4000, action: null }),
    });
}

/** The rows, for a menu that is open. */
export function MakeRows({ source, phone }: { source: MakeSource; phone: boolean }) {
  const connected = useConnected(true);
  const copied = (text: string, done: string) => void copyText(text).then((ok) => (ok ? toast(done) : toast.error(MAKE_COPY.copyFailed)));
  const run = async (choice: MakeChoice) => {
    if (choice.does === "copyLine") return copied(choice.text, choice.done);
    if (choice.does === "follow" && typeof source.follow === "function") return source.follow();
    if (choice.does === "copyAll") {
      try {
        await copyPart(await source.text(), 0);
      } catch {
        toast.error(MAKE_COPY.copyFailed);
      }
    }
  };
  const row = { ...menuItem(true, phone), display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, minWidth: 240 } as const;
  return (
    <>
      {makeChoices(source.what, connected).map((choice) => {
        const words = (
          <>
            <span>{choice.label}</span>
            <span style={{ ...BESIDE, whiteSpace: "nowrap" }}>{choice.beside}</span>
          </>
        );
        const href = choice.does === "open" ? choice.href : choice.does === "follow" && typeof source.follow === "string" ? source.follow : null;
        return href ? (
          <Menu.Item key={choice.id} asChild style={{ ...row, textDecoration: "none", color: t.text }}>
            <a href={href} {...(choice.does === "open" ? { target: "_blank", rel: "noopener noreferrer" } : null)}>
              {words}
            </a>
          </Menu.Item>
        ) : (
          <Menu.Item key={choice.id} style={row} onSelect={() => void run(choice)}>
            {words}
          </Menu.Item>
        );
      })}
      {source.alsoNeeds ? <p style={{ ...BESIDE, margin: 0, padding: `${space[1]}px 12px ${space[2]}px`, maxWidth: 320, whiteSpace: "normal" }}>{MAKE_COPY.alsoNeeds(source.alsoNeeds)}</p> : null}
    </>
  );
}

export function MakeMenu({ source, trigger, phone = false, wide = false, defaultOpen }: { source: MakeSource; trigger: ReactElement; phone?: boolean; /** As wide as its button. */ wide?: boolean; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(Boolean(defaultOpen));
  return (
    <Menu.Root open={open} onOpenChange={setOpen}>
      <Menu.Trigger asChild>{trigger}</Menu.Trigger>
      <Menu.Portal>
        <MenuContent align="end" sideOffset={8} style={{ ...menuSurface(), ...(wide ? { width: "var(--radix-dropdown-menu-trigger-width)" } : null) }}>
          <MakeRows source={source} phone={phone} />
        </MenuContent>
      </Menu.Portal>
    </Menu.Root>
  );
}
