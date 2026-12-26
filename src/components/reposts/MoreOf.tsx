/* RP-04: More on a repost's card: a menu from 768, the site's sheet below it. The card says what is in it; Copy link is always last. */

import { useState } from "react";
import { toast } from "sonner";

import { MoreButton } from "@/components/gallery/MoreButton";
import { MoreSheet } from "@/components/shell/MoreSheet";
import type { MoreItem } from "@/components/shell/phoneBarRegistry";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { COPY_LINK_FAILED, DONE } from "@/lib/copy/copy";
import { copyToClipboard } from "@/lib/deepLink";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { PageLink } from "@/lib/routing/PageLink";
import { siteUrl } from "@/lib/site";

export interface MoreOfProps {
  /** The page Copy link gives. */
  to: string;
  /** What Share calls it. */
  name: string;
  items: readonly MoreItem[];
  phone: boolean;
  box: number;
  hit: number;
}

export function MoreOf({ to, name, items, phone, box, hit }: MoreOfProps) {
  const [open, setOpen] = useState(false);
  const link = siteUrl(to);
  if (phone) {
    return (
      <>
        <MoreButton onPress={() => setOpen(true)} box={box} hit={hit} />
        <MoreSheet open={open} onOpenChange={setOpen} link={link} name={name} items={items} />
      </>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <MoreButton box={box} hit={hit} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items.map((one) =>
          one.to ? (
            <DropdownMenuItem key={one.label} asChild>
              <PageLink to={one.to}>{one.label}</PageLink>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem key={one.label} disabled={one.disabled} onSelect={one.onSelect}>
              {one.label}
            </DropdownMenuItem>
          ),
        )}
        <DropdownMenuItem onSelect={() => void copyToClipboard(link).then((ok) => toast(ok ? DONE.linkCopied : COPY_LINK_FAILED))}>{REPOST_COPY.copyLink}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
