// RP-01: the More of a build's card that has none of its own: Rebuild first, then the build, its builder and Copy link. A menu from
// 768, the phone's sheet below it. Drawn only once reposts are live, when the row's Rebuild has given its place to Repost.
import { useState } from "react";

import { MoreSheet } from "@/components/shell/MoreSheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { COPY_LINK_FAILED, DONE } from "@/lib/copy/copy";
import { copyToClipboard } from "@/lib/deepLink";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { PageLink } from "@/lib/routing/PageLink";
import { siteUrl } from "@/lib/site";

import { MoreButton } from "./MoreButton";
import { buildMoreItems, type BuildMoreOf } from "./buildMoreItems";

export function BuildMoreMenu({ title, phone, box, hit, ...of }: BuildMoreOf & { title: string; phone: boolean; box?: number; hit?: number }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const items = buildMoreItems(of, true);
  const link = siteUrl(`/b2/${of.slug}`);
  if (phone) {
    return (
      <>
        <MoreButton onPress={() => setOpen(true)} box={box} hit={hit} />
        <MoreSheet open={open} onOpenChange={setOpen} link={link} name={title} items={items} />
      </>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <MoreButton box={box} hit={hit} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items.map((item) => (
          <DropdownMenuItem key={item.label} asChild>
            <PageLink to={item.to ?? ""}>{item.label}</PageLink>
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem onSelect={() => void copyToClipboard(link).then((ok) => toast({ title: ok ? DONE.linkCopied : COPY_LINK_FAILED }))}>{REPOST_COPY.copyLink}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default BuildMoreMenu;
